import type { Bay, ExpeditionRecord, OperationStatus, OperationTotals, Pallet, PalletCondition, PalletContentLine, ReceptionRecord, ReferenceLine, SupplierLine } from "./types";
import { sanitizeCode, sanitizeOptional, sanitizeText } from "./sanitize";

export const operationStatusLabels: Record<OperationStatus, string> = {
  brouillon: "Brouillon",
  en_cours: "En cours",
  validee: "Validée",
  annulee: "Annulée",
};

export function makeId(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}

export function normalizeSearchText(value: string) {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function normalizeSupplierName(value: string) {
  const cleaned = sanitizeText(value, 90).replace(/\s+/g, " ").trim();
  if (!cleaned) return "";
  return cleaned
    .toLocaleLowerCase("fr-FR")
    .split(/([\s'-])/)
    .map((part) => (/^[\s'-]$/.test(part) ? part : part.charAt(0).toLocaleUpperCase("fr-FR") + part.slice(1)))
    .join("");
}

export function supplierKey(value: string) {
  return normalizeSearchText(value);
}

export function newPalletContentLine(): PalletContentLine {
  return {
    id: makeId("cnt"),
    reference: "",
    quantity: "",
    condition: "conforme",
  };
}

export function newReferenceLine(): ReferenceLine {
  const content = newPalletContentLine();
  return {
    id: makeId("ref"),
    reference: "",
    palletCount: "",
    quantity: "",
    condition: "conforme",
    contents: [content],
  };
}

export function newSupplierLine(name = ""): SupplierLine {
  return {
    id: makeId("sup"),
    supplier: name,
    references: [newReferenceLine()],
  };
}

function formatDay(value: Date) {
  return `${value.getFullYear()}${String(value.getMonth() + 1).padStart(2, "0")}${String(value.getDate()).padStart(2, "0")}`;
}

export function nextOperationNumber(prefix: "REC" | "EXP", existing: Array<{ number: string }>, now = new Date()) {
  const day = formatDay(now);
  const count = existing.filter((item) => item.number.startsWith(`${prefix}-${day}-`)).length + 1;
  return `${prefix}-${day}-${String(count).padStart(4, "0")}`;
}

export function getReferenceContents(reference: ReferenceLine): PalletContentLine[] {
  const contents = (reference.contents ?? [])
    .map((content) => ({
      ...content,
      reference: sanitizeCode(content.reference || reference.reference, 80),
      quantity: Math.max(0, Math.floor(Number(content.quantity) || 0)),
      condition: content.condition ?? reference.condition ?? "conforme" as PalletCondition,
      comments: sanitizeOptional(content.comments, 220),
    }))
    .filter((content) => content.reference || content.quantity > 0);

  if (contents.length) return contents;

  return [{
    id: makeId("cnt"),
    reference: sanitizeCode(reference.reference, 80),
    quantity: Math.max(0, Math.floor(Number(reference.quantity) || 0)),
    condition: reference.condition ?? "conforme",
    comments: sanitizeOptional(reference.comments, 220),
  }];
}

export function calculateReferenceQuantity(reference: ReferenceLine) {
  const palletCount = Math.max(0, Math.floor(Number(reference.palletCount) || 0));
  const contents = getReferenceContents(reference);
  if ((reference.contents?.length ?? 0) > 0) {
    const perPallet = contents.reduce((sum, content) => sum + Math.max(0, Number(content.quantity) || 0), 0);
    return perPallet * Math.max(1, palletCount);
  }
  return Math.max(0, Math.floor(Number(reference.quantity) || 0));
}

export function getReferenceMainLabel(reference: ReferenceLine) {
  const contents = getReferenceContents(reference).filter((content) => content.reference);
  if (contents.length > 1) return contents.map((content) => content.reference).join(" + ");
  return contents[0]?.reference || reference.reference;
}

export function getReferenceCondition(reference: ReferenceLine): PalletCondition {
  const contents = getReferenceContents(reference);
  if (contents.some((content) => content.condition === "litige")) return "litige";
  if (contents.some((content) => content.condition === "abimee")) return "abimee";
  return reference.condition ?? "conforme";
}

export function calculateSupplierTotals(supplier: SupplierLine) {
  return supplier.references.reduce(
    (total, reference) => ({
      palletCount: total.palletCount + Math.max(0, Number(reference.palletCount) || 0),
      quantity: total.quantity + calculateReferenceQuantity(reference),
      referenceCount: total.referenceCount + 1,
    }),
    { palletCount: 0, quantity: 0, referenceCount: 0 },
  );
}

export function calculateOperationTotals(suppliers: SupplierLine[]): OperationTotals {
  return suppliers.reduce(
    (total, supplier) => {
      const supplierTotals = calculateSupplierTotals(supplier);
      return {
        supplierCount: total.supplierCount + 1,
        palletCount: total.palletCount + supplierTotals.palletCount,
        quantity: total.quantity + supplierTotals.quantity,
        referenceCount: total.referenceCount + supplierTotals.referenceCount,
      };
    },
    { supplierCount: 0, palletCount: 0, quantity: 0, referenceCount: 0 },
  );
}

export function cleanSupplierLines(suppliers: SupplierLine[]) {
  return suppliers.map((supplier) => ({
    ...supplier,
    supplier: normalizeSupplierName(supplier.supplier),
    references: supplier.references.map((reference) => {
      const contents = getReferenceContents(reference);
      const enrichedReference = { ...reference, contents };
      return {
        ...reference,
        reference: sanitizeCode(getReferenceMainLabel(enrichedReference), 120),
        palletCount: Math.max(0, Math.floor(Number(reference.palletCount) || 0)),
        quantity: calculateReferenceQuantity(enrichedReference),
        condition: getReferenceCondition(enrichedReference),
        comments: sanitizeOptional(reference.comments, 220),
        contents,
      };
    }),
  }));
}

export function validateSupplierLines(suppliers: SupplierLine[]) {
  const errors: string[] = [];
  if (!suppliers.length) errors.push("Ajoutez au moins un fournisseur.");

  suppliers.forEach((supplier, supplierIndex) => {
    const supplierLabel = supplier.supplier.trim() || `Fournisseur ${supplierIndex + 1}`;
    if (!supplier.supplier.trim()) errors.push(`${supplierLabel} : le nom du fournisseur est obligatoire.`);
    if (!supplier.references.length) errors.push(`${supplierLabel} : ajoutez au moins une référence.`);

    supplier.references.forEach((reference, referenceIndex) => {
      const label = `${supplierLabel} / palette ${referenceIndex + 1}`;
      const contents = reference.contents?.length ? reference.contents : [{
        id: makeId("cnt"),
        reference: reference.reference,
        quantity: reference.quantity,
        condition: reference.condition,
        comments: reference.comments,
      }];
      if (Number(reference.palletCount) <= 0) errors.push(`${label} : le nombre de palettes doit être supérieur à 0.`);
      if (!contents.length) errors.push(`${label} : ajoutez au moins une référence à la palette.`);
      contents.forEach((content, contentIndex) => {
        const contentLabel = `${label} / référence ${contentIndex + 1}`;
        if (!content.reference.trim()) errors.push(`${contentLabel} : la référence est obligatoire.`);
        if (Number(content.quantity) <= 0) errors.push(`${contentLabel} : la quantité doit être supérieure à 0.`);
      });
    });
  });

  return errors;
}

export function supplierLineHasData(supplier: SupplierLine) {
  return Boolean(
    supplier.supplier.trim()
    || supplier.references.some((reference) =>
      reference.reference.trim()
      || Number(reference.palletCount) > 0
      || Number(reference.quantity) > 0
      || (reference.contents ?? []).some((content) => content.reference.trim() || Number(content.quantity) > 0),
    ),
  );
}

export function createReceptionDraft(existing: ReceptionRecord[], now = new Date()): ReceptionRecord {
  const createdAt = now.toISOString();
  return {
    id: makeId("rec"),
    number: nextOperationNumber("REC", existing, now),
    status: "en_cours",
    createdAt,
    updatedAt: createdAt,
    deliveryNote: "",
    carrier: "",
    bay: "JAPA",
    comments: "",
    suppliers: [newSupplierLine()],
    palletIds: [],
  };
}

export function createExpeditionDraft(existing: ExpeditionRecord[], now = new Date()): ExpeditionRecord {
  const createdAt = now.toISOString();
  return {
    id: makeId("exp"),
    number: nextOperationNumber("EXP", existing, now),
    status: "en_cours",
    createdAt,
    updatedAt: createdAt,
    destination: "",
    deliveryNote: "",
    carrier: "",
    tourNumber: "",
    comments: "",
    suppliers: [],
    palletIds: [],
  };
}

export function createPalletsFromReception(reception: ReceptionRecord, existingPallets: Pallet[], validatedAt: string) {
  const pallets: Pallet[] = [];
  let sequence = 1;
  const existingIds = new Set(existingPallets.map((pallet) => pallet.id));

  for (const supplier of reception.suppliers) {
    for (const reference of supplier.references) {
      const palletCount = Math.max(0, Math.floor(Number(reference.palletCount) || 0));
      const contents = getReferenceContents(reference);
      const isMultiReference = contents.length > 1;
      const lineTotal = calculateReferenceQuantity(reference);
      const quantityPerPallet = isMultiReference
        ? contents.reduce((sum, content) => sum + Math.max(0, Number(content.quantity) || 0), 0)
        : Math.max(1, Math.floor(lineTotal / Math.max(1, palletCount)));
      const condition = getReferenceCondition(reference);
      const articleReference = isMultiReference ? contents.map((content) => content.reference).join(" + ") : getReferenceMainLabel(reference);

      for (let index = 0; index < palletCount; index += 1) {
        let id = `${reception.number}-${String(sequence).padStart(3, "0")}`;
        while (existingIds.has(id)) {
          sequence += 1;
          id = `${reception.number}-${String(sequence).padStart(3, "0")}`;
        }
        existingIds.add(id);
        pallets.push({
          id,
          code: id,
          supplier: normalizeSupplierName(supplier.supplier),
          receivedAt: validatedAt,
          articleReference,
          quantity: quantityPerPallet,
          items: contents.map((content) => ({ ...content, quantity: Math.max(0, Number(content.quantity) || 0) })),
          condition,
          carrier: reception.carrier,
          deliveryNote: reception.deliveryNote,
          bay: reception.bay,
          status: condition === "conforme" ? "en_attente" : "litige",
          receptionId: reception.id,
          receptionNumber: reception.number,
          createdAt: validatedAt,
        });
        sequence += 1;
      }
    }
  }

  return pallets;
}

export function createManualOutOfStockPalletsFromExpedition(expedition: ExpeditionRecord, existingPallets: Pallet[], validatedAt: string) {
  const pallets: Pallet[] = [];
  let sequence = 1;
  const existingIds = new Set(existingPallets.map((pallet) => pallet.id));

  for (const supplier of expedition.suppliers) {
    for (const reference of supplier.references) {
      const palletCount = Math.max(0, Math.floor(Number(reference.palletCount) || 0));
      const contents = getReferenceContents(reference);
      const isMultiReference = contents.length > 1;
      const lineTotal = calculateReferenceQuantity(reference);
      const quantityPerPallet = isMultiReference
        ? contents.reduce((sum, content) => sum + Math.max(0, Number(content.quantity) || 0), 0)
        : Math.max(1, Math.floor(lineTotal / Math.max(1, palletCount)));
      const condition = getReferenceCondition(reference);
      const articleReference = isMultiReference ? contents.map((content) => content.reference).join(" + ") : getReferenceMainLabel(reference);

      for (let index = 0; index < palletCount; index += 1) {
        let id = `${expedition.number}-MAN-${String(sequence).padStart(3, "0")}`;
        while (existingIds.has(id)) {
          sequence += 1;
          id = `${expedition.number}-MAN-${String(sequence).padStart(3, "0")}`;
        }
        existingIds.add(id);
        pallets.push({
          id,
          code: id,
          supplier: normalizeSupplierName(supplier.supplier),
          receivedAt: validatedAt,
          articleReference,
          quantity: quantityPerPallet,
          items: contents.map((content) => ({ ...content, quantity: Math.max(0, Number(content.quantity) || 0) })),
          condition,
          carrier: expedition.carrier,
          deliveryNote: expedition.deliveryNote,
          bay: "JAPA",
          status: "ajout_manuel_hors_stock",
          expeditionId: expedition.id,
          expeditionNumber: expedition.number,
          destination: expedition.destination,
          createdAt: validatedAt,
          shippedAt: validatedAt,
          manualOutOfStock: true,
        });
        sequence += 1;
      }
    }
  }

  return pallets;
}

export function operationMatchesSearch(operation: ReceptionRecord | ExpeditionRecord, query: string) {
  const term = normalizeSearchText(query);
  if (!term) return true;
  const base = [
    operation.number,
    operation.deliveryNote,
    operation.carrier,
    "destination" in operation ? operation.destination : "",
    ...operation.suppliers.flatMap((supplier) => [
      supplier.supplier,
      ...supplier.references.flatMap((reference) => [
        reference.reference,
        ...getReferenceContents(reference).map((content) => content.reference),
      ]),
    ]),
  ];
  return base.some((value) => normalizeSearchText(value).includes(term));
}

export function palletMatchesSearch(pallet: Pallet, query: string) {
  const term = normalizeSearchText(query);
  if (!term) return true;
  return [
    pallet.code,
    pallet.supplier,
    pallet.articleReference,
    ...(pallet.items ?? []).map((item) => item.reference),
    pallet.deliveryNote,
    pallet.carrier,
    pallet.receptionNumber ?? "",
    pallet.expeditionNumber ?? "",
  ].some((value) => normalizeSearchText(value).includes(term));
}
