import { calculateOperationTotals, calculateReferenceQuantity, calculateSupplierTotals, getReferenceContents } from "./operation-model";
import type { AppSettings } from "./settings";
import { sanitizeOptional, sanitizeText } from "./sanitize";
import type { ExpeditionRecord, GeneratedDocument, Pallet, ReceptionInput, ReceptionRecord, Shipment, SupplierLine } from "./types";

function formatDay(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}

export function nextDocumentNumber(prefix: "BL" | "REC", documents: GeneratedDocument[], now = new Date()) {
  const day = formatDay(now);
  const sameDayCount = documents.filter((document) => document.number.startsWith(`${prefix}-${day}-`)).length;
  return `${prefix}-${day}-${String(sameDayCount + 1).padStart(4, "0")}`;
}

function activeOperatorCode(settings: AppSettings) {
  const profile = settings.users.testProfiles.find((item) => item.id === settings.users.activeTestUserId) ?? settings.users.testProfiles[0];
  if (!profile) return "OPERATEUR-LOCAL";
  return `${profile.avatar || "OP"}-${profile.id}`.toUpperCase();
}

function supplierPayload(suppliers: SupplierLine[]) {
  return suppliers.map((supplier) => {
    const totals = calculateSupplierTotals(supplier);
    return {
      supplier: supplier.supplier,
      references: supplier.references.map((reference) => ({
        reference: reference.reference,
        palletCount: Number(reference.palletCount) || 0,
        quantity: calculateReferenceQuantity(reference),
        condition: reference.condition,
        comments: reference.comments,
        contents: getReferenceContents(reference).map((content) => ({
          reference: content.reference,
          quantity: Number(content.quantity) || 0,
          condition: content.condition,
          comments: content.comments,
        })),
      })),
      palletTotal: totals.palletCount,
      quantityTotal: totals.quantity,
    };
  });
}

export function createDeliveryNoteDocument(params: {
  shipment: Shipment;
  pallets: Pallet[];
  settings: AppSettings;
  documents: GeneratedDocument[];
  createdAt?: Date;
}): GeneratedDocument {
  const createdAt = params.createdAt ?? new Date();
  const number = nextDocumentNumber("BL", params.documents, createdAt);

  return {
    id: crypto.randomUUID(),
    type: "delivery_note",
    number,
    title: `Bon de livraison ${number}`,
    createdAt: createdAt.toISOString(),
    relatedType: "expedition",
    relatedId: params.shipment.id,
    status: "genere",
    payload: {
      siteSender: sanitizeText(params.settings.site.siteName || "Cross-dock JTEKT"),
      siteRecipient: sanitizeText(params.shipment.destination),
      carrier: sanitizeOptional(params.shipment.carrier, 80),
      reference: sanitizeText(params.shipment.tourNumber, 80),
      palletCount: params.shipment.palletIds.length,
      packagingType: "Palettes Europe / emballages industriels",
      comments: sanitizeOptional(params.shipment.comment, 260),
      operatorCode: activeOperatorCode(params.settings),
      palletCodes: params.pallets.map((pallet) => pallet.code),
    },
  };
}

export function createReceptionReportDocument(params: {
  input: ReceptionInput;
  pallets: Pallet[];
  settings: AppSettings;
  documents: GeneratedDocument[];
  createdAt?: Date;
}): GeneratedDocument {
  const createdAt = params.createdAt ?? new Date();
  const number = nextDocumentNumber("REC", params.documents, createdAt);
  const hasDispute = params.input.condition !== "conforme";

  return {
    id: crypto.randomUUID(),
    type: "reception_report",
    number,
    title: `Document de réception ${number}`,
    createdAt: createdAt.toISOString(),
    relatedType: "reception",
    relatedId: params.pallets[0]?.id ?? number,
    status: "genere",
    payload: {
      origin: sanitizeText(params.input.supplier),
      receptionSite: sanitizeText(params.settings.site.siteName || "Cross-dock JTEKT"),
      carrier: sanitizeOptional(params.input.carrier, 80),
      reference: sanitizeText(params.input.deliveryNote, 80),
      palletCount: params.pallets.length,
      comments: hasDispute ? "Contrôle nécessaire à la réception." : "Réception conforme aux informations saisies.",
      operatorCode: activeOperatorCode(params.settings),
      palletCodes: params.pallets.map((pallet) => pallet.code),
      disputeSummary: hasDispute ? `Etat déclaré : ${params.input.condition}` : "Aucun écart déclaré",
      conformityStatus: hasDispute ? "Non conforme / litige" : "Conforme",
    },
  };
}

export function createReceptionOperationDocument(params: {
  reception: ReceptionRecord;
  pallets: Pallet[];
  settings: AppSettings;
  documents: GeneratedDocument[];
  createdAt?: Date;
}): GeneratedDocument {
  const createdAt = params.createdAt ?? new Date();
  const number = nextDocumentNumber("REC", params.documents, createdAt);
  const totals = calculateOperationTotals(params.reception.suppliers);
  const hasDispute = params.reception.suppliers.some((supplier) => supplier.references.some((reference) => reference.condition && reference.condition !== "conforme"));

  return {
    id: crypto.randomUUID(),
    type: "reception_report",
    number,
    title: `Document de réception ${params.reception.number}`,
    createdAt: createdAt.toISOString(),
    relatedType: "reception",
    relatedId: params.reception.id,
    status: "genere",
    payload: {
      origin: `${totals.supplierCount} fournisseur(s)`,
      receptionSite: sanitizeText(params.settings.site.siteName || "Cross-dock JTEKT"),
      carrier: sanitizeOptional(params.reception.carrier, 80),
      reference: sanitizeText(params.reception.number, 80),
      palletCount: totals.palletCount,
      totalQuantity: totals.quantity,
      comments: sanitizeOptional(params.reception.comments, 260),
      operatorCode: activeOperatorCode(params.settings),
      palletCodes: params.pallets.map((pallet) => pallet.code),
      suppliers: supplierPayload(params.reception.suppliers),
      disputeSummary: hasDispute ? "Une ou plusieurs références sont non conformes ou en litige." : "Aucun écart déclaré",
      conformityStatus: hasDispute ? "Non conforme / litige" : "Conforme",
    },
  };
}

export function createExpeditionOperationDocument(params: {
  expedition: ExpeditionRecord;
  pallets: Pallet[];
  settings: AppSettings;
  documents: GeneratedDocument[];
  createdAt?: Date;
}): GeneratedDocument {
  const createdAt = params.createdAt ?? new Date();
  const number = nextDocumentNumber("BL", params.documents, createdAt);
  const totals = calculateOperationTotals(params.expedition.suppliers);

  return {
    id: crypto.randomUUID(),
    type: "delivery_note",
    number,
    title: `Bon de livraison ${params.expedition.number}`,
    createdAt: createdAt.toISOString(),
    relatedType: "expedition",
    relatedId: params.expedition.id,
    status: "genere",
    payload: {
      siteSender: sanitizeText(params.settings.site.siteName || "Cross-dock JTEKT"),
      siteRecipient: sanitizeText(params.expedition.destination),
      carrier: sanitizeOptional(params.expedition.carrier, 80),
      reference: sanitizeText(params.expedition.number, 80),
      palletCount: totals.palletCount || params.pallets.length,
      totalQuantity: totals.quantity,
      packagingType: "Palettes Europe / emballages industriels",
      comments: sanitizeOptional(params.expedition.comments, 260),
      operatorCode: activeOperatorCode(params.settings),
      palletCodes: params.pallets.map((pallet) => pallet.code),
      suppliers: supplierPayload(params.expedition.suppliers),
    },
  };
}
