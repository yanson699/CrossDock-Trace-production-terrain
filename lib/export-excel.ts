import { calculateReferenceQuantity, getReferenceContents } from "./operation-model";
import type { ExpeditionRecord, Pallet, ReceptionRecord } from "./types";

function escapeHtml(value: string | number | boolean | undefined) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatDate(value?: string) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("fr-FR");
}

const columns = [
  "Type",
  "Date",
  "Numéro opération",
  "BL",
  "Transporteur",
  "Travée",
  "Destination",
  "Fournisseur",
  "Référence",
  "Identifiant palette",
  "Nombre palettes",
  "Quantité",
  "État",
  "Commentaires",
  "Statut",
  "Ajout hors stock",
];

function receptionRows(receptions: ReceptionRecord[]) {
  return receptions.flatMap((reception) =>
    reception.suppliers.flatMap((supplier) =>
      supplier.references.flatMap((reference) => {
        const contents = getReferenceContents(reference);
        const hasMulti = contents.length > 1;
        return contents.map((content) => [
          "Réception",
          formatDate(reception.validatedAt ?? reception.createdAt),
          reception.number,
          reception.deliveryNote,
          reception.carrier,
          reception.bay,
          "",
          supplier.supplier,
          hasMulti ? content.reference : reference.reference,
          "",
          reference.palletCount || 0,
          hasMulti ? Number(content.quantity) || 0 : calculateReferenceQuantity(reference),
          content.condition ?? reference.condition ?? "conforme",
          [content.comments, reference.comments, reception.comments].filter(Boolean).join(" / "),
          reception.status,
          "Non",
        ]);
      }),
    ),
  );
}

function expeditionRows(expeditions: ExpeditionRecord[]) {
  return expeditions.flatMap((expedition) =>
    expedition.suppliers.flatMap((supplier) =>
      supplier.references.flatMap((reference) => {
        const contents = getReferenceContents(reference);
        const hasMulti = contents.length > 1;
        return contents.map((content) => [
          "Expédition - manque palettes stock",
          formatDate(expedition.validatedAt ?? expedition.createdAt),
          expedition.number,
          expedition.deliveryNote,
          expedition.carrier,
          "",
          expedition.destination,
          supplier.supplier,
          hasMulti ? content.reference : reference.reference,
          "",
          reference.palletCount || 0,
          hasMulti ? Number(content.quantity) || 0 : calculateReferenceQuantity(reference),
          content.condition ?? reference.condition ?? "conforme",
          [content.comments, reference.comments, expedition.comments].filter(Boolean).join(" / "),
          expedition.status,
          "Oui",
        ]);
      }),
    ),
  );
}

function palletRows(pallets: Pallet[]) {
  return pallets.flatMap((pallet) => {
    const contents = pallet.items?.length ? pallet.items : [{ id: `${pallet.id}-item`, reference: pallet.articleReference, quantity: pallet.quantity, condition: pallet.condition }];
    return contents.map((content) => [
      "Palette",
      formatDate(pallet.shippedAt ?? pallet.receivedAt),
      pallet.expeditionNumber ?? pallet.receptionNumber ?? "",
      pallet.deliveryNote,
      pallet.carrier,
      pallet.bay,
      pallet.destination ?? "",
      pallet.supplier,
      content.reference,
      pallet.code,
      1,
      Number(content.quantity) || pallet.quantity,
      content.condition ?? pallet.condition,
      content.comments ?? "",
      pallet.status,
      pallet.manualOutOfStock || pallet.status === "ajout_manuel_hors_stock" ? "Oui" : "Non",
    ]);
  });
}

function downloadRows(rows: Array<Array<string | number | boolean>>, filePrefix: string) {
  const html = `<!doctype html><html><head><meta charset="utf-8" /></head><body><table border="1"><thead><tr>${columns.map((column) => `<th>${escapeHtml(column)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></body></html>`;
  const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${filePrefix}-${new Date().toISOString().slice(0, 10)}.xls`;
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadReceptionExcel(receptions: ReceptionRecord[]) {
  downloadRows(receptionRows(receptions), "crossdock-receptions");
}

export function downloadTraceabilityExcel(params: {
  receptions: ReceptionRecord[];
  expeditions: ExpeditionRecord[];
  pallets: Pallet[];
}) {
  downloadRows([
    ...receptionRows(params.receptions),
    ...expeditionRows(params.expeditions),
    ...palletRows(params.pallets),
  ], "crossdock-traceabilite");
}
