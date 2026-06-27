"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { demoDisputes, demoPallets, demoShipments } from "@/lib/demo-data";
import { createDeliveryNoteDocument, createExpeditionOperationDocument, createReceptionOperationDocument, createReceptionReportDocument } from "@/lib/document-records";
import { createExpeditionDraft, createManualOutOfStockPalletsFromExpedition, createPalletsFromReception, createReceptionDraft, cleanSupplierLines, supplierLineHasData, validateSupplierLines } from "@/lib/operation-model";
import { sanitizeCode, sanitizeOptional, sanitizeText } from "@/lib/sanitize";
import { getSupabaseClient } from "@/lib/supabase";
import { fetchTraceabilitySnapshot, insertActionLog, releasePalletsForShipment, updatePalletsStatusForReception, upsertGeneratedDocument, upsertPallets, upsertReceptionRecord, upsertShipmentRecord } from "@/lib/supabase-repository";
import type { AuditLog, Dispute, ExpeditionRecord, GeneratedDocument, Pallet, ReceptionInput, ReceptionRecord, Shipment, ShipmentInput } from "@/lib/types";
import { useSettings } from "@/providers/settings-provider";

interface TraceabilityContextValue {
  pallets: Pallet[];
  shipments: Shipment[];
  disputes: Dispute[];
  documents: GeneratedDocument[];
  receptions: ReceptionRecord[];
  expeditions: ExpeditionRecord[];
  auditLogs: AuditLog[];
  loading: boolean;
  connected: boolean;
  addReception: (input: ReceptionInput) => Promise<Pallet[]>;
  createShipment: (input: ShipmentInput) => Promise<Shipment>;
  createDispute: (input: Omit<Dispute, "id" | "createdAt" | "status">) => Promise<Dispute>;
  createReception: () => ReceptionRecord;
  saveReception: (reception: ReceptionRecord) => void;
  validateReception: (receptionId: string, draft?: ReceptionRecord) => Promise<ReceptionRecord>;
  cancelReception: (receptionId: string) => void;
  createExpedition: () => ExpeditionRecord;
  saveExpedition: (expedition: ExpeditionRecord) => void;
  validateExpedition: (expeditionId: string, draft?: ExpeditionRecord) => Promise<ExpeditionRecord>;
  cancelExpedition: (expeditionId: string) => void;
  addAuditLog: (input: Omit<AuditLog, "id" | "createdAt" | "user"> & { user?: string }) => void;
  resetTestData: () => void;
}

const TraceabilityContext = createContext<TraceabilityContextValue | null>(null);
const STORAGE_KEY = "crossdock-trace-data-v3";
const LEGACY_STORAGE_KEY = "crossdock-trace-data-v2";
const AUDIT_STORAGE_KEY = "crossdock-trace-audit-v1";

const emptyState = {
  pallets: [] as Pallet[],
  shipments: [] as Shipment[],
  disputes: [] as Dispute[],
  documents: [] as GeneratedDocument[],
  receptions: [] as ReceptionRecord[],
  expeditions: [] as ExpeditionRecord[],
  auditLogs: [] as AuditLog[],
};

const deprecatedDemoPalletIds = new Set(["pal-001", "pal-002", "pal-003", "pal-004", "pal-005", "pal-006", "pal-007", "pal-008", "pal-009"]);
const deprecatedDemoShipmentIds = new Set(["exp-001", "exp-002"]);
const deprecatedDemoDisputeIds = new Set(["lit-001"]);

function removeDeprecatedDemoData(parsed: any) {
  return {
    pallets: (parsed.pallets ?? []).filter((pallet: Pallet) => !deprecatedDemoPalletIds.has(pallet.id)),
    shipments: (parsed.shipments ?? []).filter((shipment: Shipment) => !deprecatedDemoShipmentIds.has(shipment.id)),
    disputes: (parsed.disputes ?? []).filter((dispute: Dispute) => !deprecatedDemoDisputeIds.has(dispute.id)),
    documents: parsed.documents ?? [],
    receptions: parsed.receptions ?? [],
    expeditions: parsed.expeditions ?? [],
    auditLogs: parsed.auditLogs ?? JSON.parse(localStorage.getItem(AUDIT_STORAGE_KEY) ?? "[]"),
  };
}

function summarizeOperationChanges(previous: ReceptionRecord | ExpeditionRecord | undefined, next: ReceptionRecord | ExpeditionRecord) {
  if (!previous) return next.number;
  const changes: string[] = [];
  const add = (label: string, before?: string, after?: string) => {
    if ((before ?? "") !== (after ?? "")) changes.push(`${label}: "${before || "-"}" -> "${after || "-"}"`);
  };

  add("BL", previous.deliveryNote, next.deliveryNote);
  add("Transporteur", previous.carrier, next.carrier);
  add("Commentaires", previous.comments, next.comments);
  if ("destination" in previous && "destination" in next) add("Destination", previous.destination, next.destination);
  if ("tourNumber" in previous && "tourNumber" in next) add("Tournée", previous.tourNumber, next.tourNumber);
  if ("bay" in previous && "bay" in next) add("Travée", previous.bay, next.bay);
  if (JSON.stringify(previous.suppliers) !== JSON.stringify(next.suppliers)) changes.push("Détail fournisseurs/références modifié");

  return changes.length ? `${next.number} · ${changes.join(" ; ")}` : `${next.number} · aucune différence détectée`;
}

export function TraceabilityProvider({ children }: { children: React.ReactNode }) {
  const { settings } = useSettings();
  const [pallets, setPallets] = useState<Pallet[]>(emptyState.pallets);
  const [shipments, setShipments] = useState<Shipment[]>(emptyState.shipments);
  const [disputes, setDisputes] = useState<Dispute[]>(emptyState.disputes);
  const [documents, setDocuments] = useState<GeneratedDocument[]>(emptyState.documents);
  const [receptions, setReceptions] = useState<ReceptionRecord[]>(emptyState.receptions);
  const [expeditions, setExpeditions] = useState<ExpeditionRecord[]>(emptyState.expeditions);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(emptyState.auditLogs);
  const [loading, setLoading] = useState(true);
  const supabase = useMemo(() => getSupabaseClient(), []);

  const currentUser = useMemo(() => {
    const profile = settings.users.testProfiles.find((item) => item.id === settings.users.activeTestUserId) ?? settings.users.testProfiles[0];
    return profile ? `${profile.avatar}-${profile.id}`.toUpperCase() : "OPERATEUR";
  }, [settings.users.activeTestUserId, settings.users.testProfiles]);

  const addAuditLog = useCallback((input: Omit<AuditLog, "id" | "createdAt" | "user"> & { user?: string }) => {
    const log: AuditLog = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      user: input.user ?? currentUser,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      details: input.details,
    };
    setAuditLogs((current) => [log, ...current].slice(0, 500));
    if (supabase) void insertActionLog(supabase, log).catch((error) => console.error(error));
  }, [currentUser, supabase]);

  useEffect(() => {
    const hydrate = async () => {
      if (supabase) {
        try {
          const snapshot = await fetchTraceabilitySnapshot(supabase);
          setPallets(snapshot.pallets);
          setShipments(snapshot.shipments);
          setDisputes(snapshot.disputes);
          setDocuments(snapshot.documents);
          setReceptions(snapshot.receptions);
          setExpeditions(snapshot.expeditions);
          setAuditLogs(snapshot.auditLogs);
        } catch (error) {
          console.error(error);
        }
        setLoading(false);
        return;
      }

      const stored = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          const cleaned = removeDeprecatedDemoData(parsed);
          setPallets(cleaned.pallets);
          setShipments(cleaned.shipments);
          setDisputes(cleaned.disputes);
          setDocuments(cleaned.documents);
          setReceptions(cleaned.receptions);
          setExpeditions(cleaned.expeditions);
          setAuditLogs(cleaned.auditLogs);
        } catch {
          setPallets([]);
          setShipments([]);
          setDisputes([]);
          setDocuments([]);
          setReceptions([]);
          setExpeditions([]);
          setAuditLogs([]);
        }
      } else {
        setAuditLogs(JSON.parse(localStorage.getItem(AUDIT_STORAGE_KEY) ?? "[]"));
      }
      setLoading(false);
    };
    void hydrate();
  }, [supabase]);

  useEffect(() => {
    if (!loading && !supabase) {
      const payload = { pallets, shipments, disputes, documents, receptions, expeditions, auditLogs };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(auditLogs));
    }
  }, [auditLogs, disputes, documents, expeditions, loading, pallets, receptions, shipments, supabase]);

  const createReception = useCallback(() => {
    const draft = createReceptionDraft(receptions);
    setReceptions((current) => [draft, ...current]);
    if (supabase) void upsertReceptionRecord(supabase, draft).catch((error) => console.error(error));
    addAuditLog({ action: "Création réception en cours", entityType: "reception", entityId: draft.id, details: draft.number });
    return draft;
  }, [addAuditLog, receptions, supabase]);

  const saveReception = useCallback((reception: ReceptionRecord) => {
    if (reception.status === "annulee") return;
    const previous = receptions.find((item) => item.id === reception.id);
    const cleaned: ReceptionRecord = {
      ...reception,
      deliveryNote: sanitizeCode(reception.deliveryNote, 80),
      carrier: sanitizeText(reception.carrier, 90),
      comments: sanitizeOptional(reception.comments, 300),
      suppliers: cleanSupplierLines(reception.suppliers),
      updatedAt: new Date().toISOString(),
    };
    setReceptions((current) => current.some((item) => item.id === cleaned.id)
      ? current.map((item) => item.id === cleaned.id ? cleaned : item)
      : [cleaned, ...current]);
    if (supabase) void upsertReceptionRecord(supabase, cleaned).catch((error) => console.error(error));
    addAuditLog({
      action: cleaned.status === "validee" ? "Modification réception validée" : "Modification brouillon réception",
      entityType: "reception",
      entityId: cleaned.id,
      details: previous && cleaned.status === "validee" ? summarizeOperationChanges(previous, cleaned) : cleaned.number,
    });
  }, [addAuditLog, receptions, supabase]);

  const validateReception = useCallback(async (receptionId: string, draft?: ReceptionRecord) => {
    const reception = draft ?? receptions.find((item) => item.id === receptionId);
    if (!reception) throw new Error("Réception introuvable.");
    if (reception.status === "validee") return reception;
    if (reception.status === "annulee") throw new Error("Une réception annulée ne peut pas être validée.");

    const cleaned: ReceptionRecord = {
      ...reception,
      deliveryNote: sanitizeCode(reception.deliveryNote, 80),
      carrier: sanitizeText(reception.carrier, 90),
      comments: sanitizeOptional(reception.comments, 300),
      suppliers: cleanSupplierLines(reception.suppliers),
    };
    const errors = [
      ...validateSupplierLines(cleaned.suppliers),
      ...(!cleaned.deliveryNote ? ["Le numéro BL est obligatoire."] : []),
      ...(!cleaned.carrier ? ["Le transporteur est obligatoire."] : []),
    ];
    if (errors.length) throw new Error(errors.join("\n"));

    const validatedAt = new Date().toISOString();
    const validated: ReceptionRecord = {
      ...cleaned,
      status: "validee",
      validatedAt,
      updatedAt: validatedAt,
    };
    const createdPallets = createPalletsFromReception(validated, pallets, validatedAt);
    validated.palletIds = createdPallets.map((pallet) => pallet.id);

    const document = createReceptionOperationDocument({ reception: validated, pallets: createdPallets, settings, documents, createdAt: new Date(validatedAt) });
    if (supabase) {
      await upsertReceptionRecord(supabase, validated);
      await upsertPallets(supabase, createdPallets);
      await upsertGeneratedDocument(supabase, document);
    }
    setReceptions((current) => current.map((item) => item.id === receptionId ? validated : item));
    setPallets((current) => [...createdPallets, ...current]);
    setDocuments((current) => [document, ...current]);
    addAuditLog({ action: "Validation définitive réception", entityType: "reception", entityId: validated.id, details: validated.number });
    return validated;
  }, [addAuditLog, documents, pallets, receptions, settings, supabase]);

  const cancelReception = useCallback((receptionId: string) => {
    const reception = receptions.find((item) => item.id === receptionId);
    if (!reception || reception.status === "annulee") return;
    const cancelledAt = new Date().toISOString();
    const cancelled = { ...reception, status: "annulee" as const, cancelledAt, updatedAt: cancelledAt };
    setReceptions((current) => current.map((item) => item.id === receptionId ? cancelled : item));
    setPallets((current) => current.map((pallet) => pallet.receptionId === receptionId ? { ...pallet, status: "annulee" } : pallet));
    if (supabase) {
      void upsertReceptionRecord(supabase, cancelled).catch((error) => console.error(error));
      void updatePalletsStatusForReception(supabase, receptionId, "annulee").catch((error) => console.error(error));
    }
    addAuditLog({ action: "Annulation réception", entityType: "reception", entityId: receptionId, details: reception.number });
  }, [addAuditLog, receptions, supabase]);

  const createExpedition = useCallback(() => {
    const draft = createExpeditionDraft(expeditions);
    setExpeditions((current) => [draft, ...current]);
    if (supabase) void upsertShipmentRecord(supabase, draft).catch((error) => console.error(error));
    addAuditLog({ action: "Création expédition en cours", entityType: "expedition", entityId: draft.id, details: draft.number });
    return draft;
  }, [addAuditLog, expeditions, supabase]);

  const saveExpedition = useCallback((expedition: ExpeditionRecord) => {
    if (expedition.status === "annulee") return;
    const previous = expeditions.find((item) => item.id === expedition.id);
    const cleaned: ExpeditionRecord = {
      ...expedition,
      destination: sanitizeText(expedition.destination, 120),
      deliveryNote: sanitizeCode(expedition.deliveryNote, 80),
      carrier: sanitizeText(expedition.carrier, 90),
      tourNumber: sanitizeCode(expedition.tourNumber, 80),
      comments: sanitizeOptional(expedition.comments, 300),
      suppliers: cleanSupplierLines(expedition.suppliers),
      updatedAt: new Date().toISOString(),
    };
    setExpeditions((current) => current.some((item) => item.id === cleaned.id)
      ? current.map((item) => item.id === cleaned.id ? cleaned : item)
      : [cleaned, ...current]);
    if (supabase) void upsertShipmentRecord(supabase, cleaned).catch((error) => console.error(error));
    addAuditLog({
      action: cleaned.status === "validee" ? "Modification expédition validée" : "Modification brouillon expédition",
      entityType: "expedition",
      entityId: cleaned.id,
      details: previous && cleaned.status === "validee" ? summarizeOperationChanges(previous, cleaned) : cleaned.number,
    });
  }, [addAuditLog, expeditions, supabase]);

  const validateExpedition = useCallback(async (expeditionId: string, draft?: ExpeditionRecord) => {
    const expedition = draft ?? expeditions.find((item) => item.id === expeditionId);
    if (!expedition) throw new Error("Expédition introuvable.");
    if (expedition.status === "validee") return expedition;
    if (expedition.status === "annulee") throw new Error("Une expédition annulée ne peut pas être validée.");

    const cleaned: ExpeditionRecord = {
      ...expedition,
      destination: sanitizeText(expedition.destination, 120),
      deliveryNote: sanitizeCode(expedition.deliveryNote, 80),
      carrier: sanitizeText(expedition.carrier, 90),
      tourNumber: sanitizeCode(expedition.tourNumber, 80),
      comments: sanitizeOptional(expedition.comments, 300),
      suppliers: cleanSupplierLines(expedition.suppliers.filter(supplierLineHasData)),
    };
    const hasManualOutOfStock = cleaned.suppliers.length > 0;
    const errors = [
      ...(hasManualOutOfStock ? validateSupplierLines(cleaned.suppliers) : []),
      ...(!cleaned.palletIds.length && !hasManualOutOfStock ? ["Sélectionnez au moins une palette du stock ou ajoutez un manque palettes stock."] : []),
      ...(!cleaned.destination ? ["La destination est obligatoire."] : []),
      ...(!cleaned.deliveryNote ? ["Le BL expédition est obligatoire."] : []),
      ...(!cleaned.carrier ? ["Le transporteur est obligatoire."] : []),
    ];
    if (errors.length) throw new Error(errors.join("\n"));

    const validatedAt = new Date().toISOString();
    const selectedStockPallets = pallets.filter((pallet) => cleaned.palletIds.includes(pallet.id));
    const manualPallets = hasManualOutOfStock ? createManualOutOfStockPalletsFromExpedition(cleaned, pallets, validatedAt) : [];
    const validated: ExpeditionRecord = {
      ...cleaned,
      status: "validee",
      validatedAt,
      updatedAt: validatedAt,
      palletIds: [...cleaned.palletIds, ...manualPallets.map((pallet) => pallet.id)],
    };
    const shipment: Shipment = {
      id: validated.id,
      number: validated.number,
      status: "validee",
      destination: validated.destination,
      departedAt: validatedAt,
      carrier: validated.carrier,
      tourNumber: validated.tourNumber || validated.number,
      deliveryNote: validated.deliveryNote,
      palletIds: validated.palletIds,
      operatorValidation: true,
      comment: validated.comments,
    };

    const updatedPallets = pallets.map((pallet) => cleaned.palletIds.includes(pallet.id) ? {
      ...pallet,
      status: "expediee" as const,
      expeditionId: validated.id,
      expeditionNumber: validated.number,
      shippedAt: validatedAt,
      destination: validated.destination,
    } : pallet);
    const document = createExpeditionOperationDocument({ expedition: validated, pallets: [...selectedStockPallets, ...manualPallets], settings, documents, createdAt: new Date(validatedAt) });
    if (supabase) {
      await upsertShipmentRecord(supabase, validated);
      await upsertPallets(supabase, [...updatedPallets.filter((pallet) => cleaned.palletIds.includes(pallet.id)), ...manualPallets]);
      await upsertGeneratedDocument(supabase, document);
    }
    setExpeditions((current) => current.map((item) => item.id === expeditionId ? validated : item));
    setShipments((current) => [shipment, ...current]);
    setPallets([...manualPallets, ...updatedPallets]);
    setDocuments((current) => [document, ...current]);
    addAuditLog({ action: "Validation définitive expédition", entityType: "expedition", entityId: validated.id, details: validated.number });
    if (manualPallets.length) {
      addAuditLog({ action: "Ajout manuel hors stock", entityType: "expedition", entityId: validated.id, details: `${manualPallets.length} palette(s) absente(s) du stock au moment de l'expédition` });
    }
    return validated;
  }, [addAuditLog, documents, expeditions, pallets, settings, supabase]);

  const cancelExpedition = useCallback((expeditionId: string) => {
    const expedition = expeditions.find((item) => item.id === expeditionId);
    if (!expedition || expedition.status === "annulee") return;
    const cancelledAt = new Date().toISOString();
    const cancelled = { ...expedition, status: "annulee" as const, cancelledAt, updatedAt: cancelledAt };
    setExpeditions((current) => current.map((item) => item.id === expeditionId ? cancelled : item));
    setShipments((current) => current.map((shipment) => shipment.id === expeditionId ? { ...shipment, status: "annulee" } : shipment));
    setPallets((current) => current.map((pallet) => pallet.expeditionId === expeditionId
      ? pallet.manualOutOfStock || pallet.status === "ajout_manuel_hors_stock"
        ? { ...pallet, status: "annulee" }
        : { ...pallet, status: "en_attente", expeditionId: undefined, expeditionNumber: undefined, shippedAt: undefined, destination: undefined }
      : pallet));
    if (supabase) {
      void upsertShipmentRecord(supabase, cancelled).catch((error) => console.error(error));
      void releasePalletsForShipment(supabase, expeditionId).catch((error) => console.error(error));
    }
    addAuditLog({ action: "Annulation expédition", entityType: "expedition", entityId: expeditionId, details: expedition.number });
  }, [addAuditLog, expeditions, supabase]);

  const addReception = useCallback(async (input: ReceptionInput) => {
    const now = new Date();
    const reception = createReceptionDraft(receptions, now);
    reception.deliveryNote = sanitizeCode(input.deliveryNote, 80);
    reception.carrier = sanitizeText(input.carrier, 90);
    reception.bay = input.bay;
    reception.suppliers = [{
      id: crypto.randomUUID(),
      supplier: sanitizeText(input.supplier, 90),
      references: [{
        id: crypto.randomUUID(),
        reference: sanitizeCode(input.articleReference, 80),
        palletCount: Math.max(1, Number(input.palletCount) || 1),
        quantity: Math.max(1, Number(input.quantity) || 1),
        condition: input.condition,
      }],
    }];
    const validatedAt = now.toISOString();
    const validated: ReceptionRecord = {
      ...reception,
      status: "validee",
      validatedAt,
      updatedAt: validatedAt,
    };
    const createdPallets = createPalletsFromReception(validated, pallets, validatedAt);
    validated.palletIds = createdPallets.map((pallet) => pallet.id);
    const document = createReceptionReportDocument({ input, pallets: createdPallets, settings, documents, createdAt: now });
    if (supabase) {
      await upsertReceptionRecord(supabase, validated);
      await upsertPallets(supabase, createdPallets);
      await upsertGeneratedDocument(supabase, document);
    }
    setReceptions((current) => [validated, ...current]);
    setPallets((current) => [...createdPallets, ...current]);
    setDocuments((current) => [document, ...current]);
    addAuditLog({ action: "Validation réception", entityType: "reception", entityId: validated.id, details: validated.number });
    return createdPallets;
  }, [addAuditLog, documents, pallets, receptions, settings, supabase]);

  const createShipment = useCallback(async (input: ShipmentInput) => {
    const selectedPallets = pallets.filter((pallet) => input.palletIds.includes(pallet.id));
    const shipment: Shipment = {
      id: crypto.randomUUID(),
      ...input,
      destination: sanitizeText(input.destination, 120),
      carrier: sanitizeText(input.carrier, 90),
      tourNumber: sanitizeCode(input.tourNumber, 80),
      comment: sanitizeOptional(input.comment, 260),
      status: "validee",
    };
    const document = createDeliveryNoteDocument({ shipment, pallets: selectedPallets, settings, documents, createdAt: new Date() });
    if (supabase) {
      await upsertPallets(supabase, selectedPallets.map((pallet) => ({
        ...pallet,
        status: "expediee",
        shippedAt: shipment.departedAt,
        destination: shipment.destination,
      })));
      await upsertGeneratedDocument(supabase, document);
    }
    setShipments((current) => [shipment, ...current]);
    setPallets((current) => current.map((pallet) => shipment.palletIds.includes(pallet.id) ? { ...pallet, status: "expediee", shippedAt: shipment.departedAt, destination: shipment.destination } : pallet));
    setDocuments((current) => [document, ...current]);
    addAuditLog({ action: "Validation expédition", entityType: "expedition", entityId: shipment.id, details: shipment.tourNumber });
    return shipment;
  }, [addAuditLog, documents, pallets, settings, supabase]);

  const createDispute = useCallback(async (input: Omit<Dispute, "id" | "createdAt" | "status">) => {
    const dispute: Dispute = { ...input, id: crypto.randomUUID(), createdAt: new Date().toISOString(), status: "ouvert" };
    setDisputes((current) => [dispute, ...current]);
    setPallets((current) => current.map((pallet) => pallet.id === dispute.palletId ? { ...pallet, status: "litige", condition: "litige", disputePhoto: dispute.photo } : pallet));
    addAuditLog({ action: "Déclaration litige", entityType: "reception", entityId: dispute.palletId, details: dispute.type });
    return dispute;
  }, [addAuditLog]);

  const resetTestData = useCallback(() => {
    setPallets(demoPallets);
    setShipments(demoShipments);
    setDisputes(demoDisputes);
    setDocuments([]);
    setReceptions([]);
    setExpeditions([]);
    setAuditLogs([]);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ pallets: demoPallets, shipments: demoShipments, disputes: demoDisputes, documents: [], receptions: [], expeditions: [], auditLogs: [] }));
  }, []);

  return (
    <TraceabilityContext.Provider value={{
      pallets,
      shipments,
      disputes,
      documents,
      receptions,
      expeditions,
      auditLogs,
      loading,
      connected: Boolean(supabase),
      addReception,
      createShipment,
      createDispute,
      createReception,
      saveReception,
      validateReception,
      cancelReception,
      createExpedition,
      saveExpedition,
      validateExpedition,
      cancelExpedition,
      addAuditLog,
      resetTestData,
    }}>
      {children}
    </TraceabilityContext.Provider>
  );
}

export function useTraceability() {
  const value = useContext(TraceabilityContext);
  if (!value) throw new Error("useTraceability must be used inside TraceabilityProvider");
  return value;
}
