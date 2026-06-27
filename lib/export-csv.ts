import { defaultSettings, type ExportColumnSetting, type ExportFormat } from "./settings";
import type { Pallet } from "./types";
import { conditionLabels, statusLabels } from "./types";

const escapeCell = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;

const columnDefinitions: Record<string, { label: string; value: (pallet: Pallet) => string | number }> = {
  code: { label: "Identifiant palette", value: (pallet) => pallet.code },
  supplier: { label: "Fournisseur", value: (pallet) => pallet.supplier },
  receivedAt: { label: "Date réception", value: (pallet) => new Date(pallet.receivedAt).toLocaleString("fr-FR") },
  articleReference: { label: "Référence article", value: (pallet) => pallet.articleReference },
  quantity: { label: "Quantité", value: (pallet) => pallet.quantity },
  condition: { label: "État", value: (pallet) => conditionLabels[pallet.condition] },
  carrier: { label: "Transporteur", value: (pallet) => pallet.carrier },
  deliveryNote: { label: "N° BL", value: (pallet) => pallet.deliveryNote },
  bay: { label: "Travée", value: (pallet) => pallet.bay },
  status: { label: "Statut", value: (pallet) => statusLabels[pallet.status] },
};

export function downloadPalletsCsv(pallets: Pallet[], columns: ExportColumnSetting[] = defaultSettings.exports.columns, format: ExportFormat = "csv") {
  const selectedColumns = columns.filter((column) => column.enabled && columnDefinitions[column.id]);
  const safeColumns = selectedColumns.length ? selectedColumns : defaultSettings.exports.columns;
  const headers = safeColumns.map((column) => column.label || columnDefinitions[column.id].label);
  const rows = pallets.map((pallet) => safeColumns.map((column) => columnDefinitions[column.id].value(pallet)));
  const csv = `\uFEFF${[headers, ...rows].map((row) => row.map(escapeCell).join(";")).join("\n")}`;
  const isExcelMode = format === "excel";
  const url = URL.createObjectURL(new Blob([csv], { type: isExcelMode ? "application/vnd.ms-excel;charset=utf-8" : "text/csv;charset=utf-8" }));
  const link = document.createElement("a");

  link.href = url;
  link.download = `crossdock-historique-${new Date().toISOString().slice(0, 10)}.${isExcelMode ? "xls" : "csv"}`;
  link.click();
  URL.revokeObjectURL(url);
}
