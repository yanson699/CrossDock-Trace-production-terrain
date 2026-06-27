import type { SupabaseClient } from "@supabase/supabase-js";
import type { AuditLog, Dispute, ExpeditionRecord, GeneratedDocument, Pallet, PalletContentLine, ReceptionRecord, ReferenceLine, Shipment, SupplierLine } from "./types";

export interface TraceabilitySnapshot {
  pallets: Pallet[];
  shipments: Shipment[];
  disputes: Dispute[];
  documents: GeneratedDocument[];
  receptions: ReceptionRecord[];
  expeditions: ExpeditionRecord[];
  auditLogs: AuditLog[];
}

function assertNoError(error: unknown, context: string) {
  if (error) {
    const message = error instanceof Error ? error.message : JSON.stringify(error);
    throw new Error(`${context} : ${message}`);
  }
}

function rowToPallet(row: Record<string, any>, items: PalletContentLine[] = []): Pallet {
  return {
    id: row.id,
    code: row.code,
    supplier: row.supplier,
    receivedAt: row.received_at,
    articleReference: row.article_reference,
    quantity: row.quantity,
    items,
    condition: row.condition,
    disputePhoto: row.dispute_photo ?? undefined,
    carrier: row.carrier,
    deliveryNote: row.delivery_note,
    bay: row.bay,
    status: row.status,
    receptionId: row.reception_id ?? undefined,
    receptionNumber: row.reception_number ?? undefined,
    expeditionId: row.shipment_id ?? undefined,
    expeditionNumber: row.shipment_number ?? undefined,
    destination: row.destination ?? undefined,
    createdAt: row.created_at ?? undefined,
    shippedAt: row.shipped_at ?? undefined,
    manualOutOfStock: row.manual_out_of_stock ?? false,
  };
}

function palletToRow(pallet: Pallet) {
  return {
    id: pallet.id,
    code: pallet.code,
    supplier: pallet.supplier,
    received_at: pallet.receivedAt,
    article_reference: pallet.articleReference,
    quantity: pallet.quantity,
    condition: pallet.condition,
    dispute_photo: pallet.disputePhoto ?? null,
    carrier: pallet.carrier,
    delivery_note: pallet.deliveryNote,
    bay: pallet.bay,
    status: pallet.status,
    reception_id: pallet.receptionId ?? null,
    reception_number: pallet.receptionNumber ?? null,
    shipment_id: pallet.expeditionId ?? null,
    shipment_number: pallet.expeditionNumber ?? null,
    destination: pallet.destination ?? null,
    manual_out_of_stock: pallet.manualOutOfStock ?? pallet.status === "ajout_manuel_hors_stock",
    created_at: pallet.createdAt ?? pallet.receivedAt,
    shipped_at: pallet.shippedAt ?? null,
  };
}

function rowToShipment(row: Record<string, any>): Shipment {
  return {
    id: row.id,
    number: row.number,
    status: row.status,
    destination: row.destination,
    departedAt: row.validated_at ?? row.created_at,
    carrier: row.carrier,
    tourNumber: row.tour_number,
    deliveryNote: row.delivery_note,
    palletIds: row.pallet_ids ?? [],
    operatorValidation: row.status === "validee",
    comment: row.comments ?? undefined,
  };
}

function rowToDocument(row: Record<string, any>): GeneratedDocument {
  return {
    id: row.id,
    type: row.type,
    number: row.number,
    title: row.title,
    createdAt: row.created_at,
    relatedType: row.related_type,
    relatedId: row.related_id,
    status: row.status,
    payload: row.payload,
  };
}

function documentToRow(document: GeneratedDocument) {
  return {
    id: document.id,
    type: document.type,
    number: document.number,
    title: document.title,
    related_type: document.relatedType,
    related_id: document.relatedId,
    status: document.status,
    payload: document.payload,
    created_at: document.createdAt,
  };
}

function rowToAudit(row: Record<string, any>): AuditLog {
  return {
    id: row.id,
    createdAt: row.created_at,
    action: row.action,
    entityType: row.entity_type,
    entityId: row.entity_id ?? undefined,
    user: row.user_label,
    details: row.details ?? undefined,
  };
}

function auditToRow(log: AuditLog) {
  return {
    id: log.id,
    created_at: log.createdAt,
    action: log.action,
    entity_type: log.entityType,
    entity_id: log.entityId ?? null,
    user_label: log.user,
    details: log.details ?? null,
  };
}

function buildSuppliers(
  supplierRows: Array<Record<string, any>>,
  itemRows: Array<Record<string, any>>,
  parentKey: "reception_id" | "shipment_id",
): Map<string, SupplierLine[]> {
  const itemBySupplier = new Map<string, ReferenceLine[]>();
  for (const item of itemRows) {
    const list = itemBySupplier.get(item.supplier_id) ?? [];
    list.push({
      id: item.id,
      reference: item.reference,
      palletCount: item.pallet_count,
      quantity: item.quantity,
      condition: item.condition ?? "conforme",
      comments: item.comments ?? undefined,
    });
    itemBySupplier.set(item.supplier_id, list);
  }

  const map = new Map<string, SupplierLine[]>();
  for (const supplier of supplierRows) {
    const list = map.get(supplier[parentKey]) ?? [];
    list.push({
      id: supplier.id,
      supplier: supplier.supplier_name,
      references: itemBySupplier.get(supplier.id) ?? [],
    });
    map.set(supplier[parentKey], list);
  }
  return map;
}

export async function fetchTraceabilitySnapshot(supabase: SupabaseClient): Promise<TraceabilitySnapshot> {
  const [
    receptionsResult,
    receptionSuppliersResult,
    receptionItemsResult,
    shipmentsResult,
    shipmentSuppliersResult,
    shipmentItemsResult,
    palletsResult,
    palletItemsResult,
    documentsResult,
    logsResult,
  ] = await Promise.all([
    supabase.from("receptions").select("*").order("created_at", { ascending: false }),
    supabase.from("reception_suppliers").select("*").order("sort_order", { ascending: true }),
    supabase.from("reception_items").select("*").order("sort_order", { ascending: true }),
    supabase.from("shipments").select("*").order("created_at", { ascending: false }),
    supabase.from("shipment_suppliers").select("*").order("sort_order", { ascending: true }),
    supabase.from("shipment_items").select("*").order("sort_order", { ascending: true }),
    supabase.from("pallets").select("*").order("created_at", { ascending: false }),
    supabase.from("pallet_items").select("*").order("sort_order", { ascending: true }),
    supabase.from("generated_documents").select("*").order("created_at", { ascending: false }),
    supabase.from("action_logs").select("*").order("created_at", { ascending: false }).limit(500),
  ]);

  [
    receptionsResult,
    receptionSuppliersResult,
    receptionItemsResult,
    shipmentsResult,
    shipmentSuppliersResult,
    shipmentItemsResult,
    palletsResult,
    palletItemsResult,
    documentsResult,
    logsResult,
  ].forEach((result, index) => assertNoError(result.error, `Lecture Supabase #${index + 1}`));

  const receptionSuppliers = buildSuppliers(receptionSuppliersResult.data ?? [], receptionItemsResult.data ?? [], "reception_id");
  const shipmentSuppliers = buildSuppliers(shipmentSuppliersResult.data ?? [], shipmentItemsResult.data ?? [], "shipment_id");
  const palletItems = new Map<string, PalletContentLine[]>();
  for (const item of palletItemsResult.data ?? []) {
    const list = palletItems.get(item.pallet_id) ?? [];
    list.push({
      id: item.id,
      reference: item.reference,
      quantity: item.quantity,
      condition: item.condition ?? "conforme",
      comments: item.comments ?? undefined,
    });
    palletItems.set(item.pallet_id, list);
  }

  const receptions: ReceptionRecord[] = (receptionsResult.data ?? []).map((row: Record<string, any>) => ({
    id: row.id,
    number: row.number,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    validatedAt: row.validated_at ?? undefined,
    cancelledAt: row.cancelled_at ?? undefined,
    deliveryNote: row.delivery_note,
    carrier: row.carrier,
    bay: row.bay,
    comments: row.comments ?? undefined,
    suppliers: receptionSuppliers.get(row.id) ?? [],
    palletIds: row.pallet_ids ?? [],
  }));

  const expeditions: ExpeditionRecord[] = (shipmentsResult.data ?? []).map((row: Record<string, any>) => ({
    id: row.id,
    number: row.number,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    validatedAt: row.validated_at ?? undefined,
    cancelledAt: row.cancelled_at ?? undefined,
    destination: row.destination,
    deliveryNote: row.delivery_note,
    carrier: row.carrier,
    tourNumber: row.tour_number,
    comments: row.comments ?? undefined,
    suppliers: shipmentSuppliers.get(row.id) ?? [],
    palletIds: row.pallet_ids ?? [],
  }));

  const shipments = (shipmentsResult.data ?? []).map(rowToShipment);

  return {
    pallets: (palletsResult.data ?? []).map((row: Record<string, any>) => rowToPallet(row, palletItems.get(row.id) ?? [])),
    shipments,
    disputes: [],
    documents: (documentsResult.data ?? []).map(rowToDocument),
    receptions,
    expeditions,
    auditLogs: (logsResult.data ?? []).map(rowToAudit),
  };
}

export async function upsertReceptionRecord(supabase: SupabaseClient, reception: ReceptionRecord) {
  const { error } = await supabase.from("receptions").upsert({
    id: reception.id,
    number: reception.number,
    status: reception.status,
    delivery_note: reception.deliveryNote,
    carrier: reception.carrier,
    bay: reception.bay,
    comments: reception.comments ?? null,
    pallet_ids: reception.palletIds,
    created_at: reception.createdAt,
    updated_at: reception.updatedAt,
    validated_at: reception.validatedAt ?? null,
    cancelled_at: reception.cancelledAt ?? null,
  });
  assertNoError(error, "Enregistrement réception");

  const deleteResult = await supabase.from("reception_suppliers").delete().eq("reception_id", reception.id);
  assertNoError(deleteResult.error, "Nettoyage fournisseurs réception");

  const suppliers = reception.suppliers.map((supplier, index) => ({
    id: supplier.id,
    reception_id: reception.id,
    supplier_name: supplier.supplier,
    sort_order: index,
  }));
  if (suppliers.length) {
    const insertSuppliers = await supabase.from("reception_suppliers").insert(suppliers);
    assertNoError(insertSuppliers.error, "Insertion fournisseurs réception");
  }

  const items = reception.suppliers.flatMap((supplier) => supplier.references.map((item, index) => ({
    id: item.id,
    supplier_id: supplier.id,
    reference: item.reference,
    pallet_count: item.palletCount,
    quantity: item.quantity,
    condition: item.condition ?? "conforme",
    comments: item.comments ?? null,
    sort_order: index,
  })));
  if (items.length) {
    const insertItems = await supabase.from("reception_items").insert(items);
    assertNoError(insertItems.error, "Insertion références réception");
  }
}

export async function upsertShipmentRecord(supabase: SupabaseClient, shipment: ExpeditionRecord) {
  const { error } = await supabase.from("shipments").upsert({
    id: shipment.id,
    number: shipment.number,
    status: shipment.status,
    destination: shipment.destination,
    delivery_note: shipment.deliveryNote,
    carrier: shipment.carrier,
    tour_number: shipment.tourNumber,
    comments: shipment.comments ?? null,
    pallet_ids: shipment.palletIds,
    created_at: shipment.createdAt,
    updated_at: shipment.updatedAt,
    validated_at: shipment.validatedAt ?? null,
    cancelled_at: shipment.cancelledAt ?? null,
  });
  assertNoError(error, "Enregistrement expédition");

  const deleteResult = await supabase.from("shipment_suppliers").delete().eq("shipment_id", shipment.id);
  assertNoError(deleteResult.error, "Nettoyage fournisseurs expédition");

  const suppliers = shipment.suppliers.map((supplier, index) => ({
    id: supplier.id,
    shipment_id: shipment.id,
    supplier_name: supplier.supplier,
    sort_order: index,
  }));
  if (suppliers.length) {
    const insertSuppliers = await supabase.from("shipment_suppliers").insert(suppliers);
    assertNoError(insertSuppliers.error, "Insertion fournisseurs expédition");
  }

  const items = shipment.suppliers.flatMap((supplier) => supplier.references.map((item, index) => ({
    id: item.id,
    supplier_id: supplier.id,
    reference: item.reference,
    pallet_count: item.palletCount,
    quantity: item.quantity,
    condition: item.condition ?? "conforme",
    comments: item.comments ?? null,
    sort_order: index,
  })));
  if (items.length) {
    const insertItems = await supabase.from("shipment_items").insert(items);
    assertNoError(insertItems.error, "Insertion références expédition");
  }
}

export async function upsertPallets(supabase: SupabaseClient, pallets: Pallet[]) {
  if (!pallets.length) return;
  const { error } = await supabase.from("pallets").upsert(pallets.map(palletToRow));
  assertNoError(error, "Enregistrement palettes");

  for (const pallet of pallets) {
    const deleteResult = await supabase.from("pallet_items").delete().eq("pallet_id", pallet.id);
    assertNoError(deleteResult.error, "Nettoyage contenu palette");
    const items = (pallet.items ?? [{
      id: `${pallet.id}-item-001`,
      reference: pallet.articleReference,
      quantity: pallet.quantity,
      condition: pallet.condition,
    }]).map((item, index) => ({
      id: item.id,
      pallet_id: pallet.id,
      reference: item.reference,
      quantity: Math.max(1, Math.floor(Number(item.quantity) || 0)),
      condition: item.condition ?? pallet.condition,
      comments: item.comments ?? null,
      sort_order: index,
    }));
    if (items.length) {
      const insertResult = await supabase.from("pallet_items").insert(items);
      assertNoError(insertResult.error, "Insertion contenu palette");
    }
  }
}

export async function upsertGeneratedDocument(supabase: SupabaseClient, document: GeneratedDocument) {
  const { error } = await supabase.from("generated_documents").upsert(documentToRow(document));
  assertNoError(error, "Enregistrement document");
}

export async function insertActionLog(supabase: SupabaseClient, log: AuditLog) {
  const { error } = await supabase.from("action_logs").insert(auditToRow(log));
  assertNoError(error, "Journalisation action");
}

export async function updatePalletsStatusForReception(supabase: SupabaseClient, receptionId: string, status: Pallet["status"]) {
  const { error } = await supabase.from("pallets").update({ status }).eq("reception_id", receptionId);
  assertNoError(error, "Mise à jour palettes réception");
}

export async function releasePalletsForShipment(supabase: SupabaseClient, shipmentId: string) {
  const manualResult = await supabase
    .from("pallets")
    .update({ status: "annulee" })
    .eq("shipment_id", shipmentId)
    .eq("manual_out_of_stock", true);
  assertNoError(manualResult.error, "Annulation palettes hors stock");

  const { error } = await supabase
    .from("pallets")
    .update({ status: "en_attente", shipment_id: null, shipment_number: null, shipped_at: null, destination: null })
    .eq("shipment_id", shipmentId)
    .eq("manual_out_of_stock", false);
  assertNoError(error, "Libération palettes expédition");
}
