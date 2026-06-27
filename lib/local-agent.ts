import type { AlertThresholds } from "./pallet-insights";
import { isActivePallet, palletAgeHours, palletAlertLevel } from "./pallet-insights";
import type { Bay, Dispute, Pallet, Shipment } from "./types";

export interface AgentKeyFigure {
  label: string;
  value: string | number;
  tone?: "neutral" | "good" | "warning" | "danger";
}

export interface AgentTable {
  columns: string[];
  rows: Array<Array<string | number>>;
}

export interface AgentChart {
  title: string;
  data: Array<{ label: string; value: number }>;
}

export interface AgentAnswer {
  title: string;
  response: string;
  keyFigures: AgentKeyFigure[];
  method: string[];
  table?: AgentTable;
  chart?: AgentChart;
}

export interface AgentDataContext {
  pallets: Pallet[];
  shipments: Shipment[];
  disputes: Dispute[];
  thresholds: AlertThresholds;
  now?: Date;
}

export const agentSuggestions = [
  "Combien de palettes ont été réceptionnées le 22/06/2026 ?",
  "Combien de palettes sont actuellement en stock ?",
  "Combien de palettes sont en retard de plus de 24h ?",
  "Quel fournisseur a eu le plus de litiges ?",
  "Combien de palettes sont dans la travée JAPA ?",
  "Donne-moi un résumé de l'activité du jour.",
  "Compare les réceptions et les expéditions par fournisseur.",
  "Quels transporteurs ont le plus de retards ?",
];

const bayValues: Bay[] = ["JAPA", "JAPL", "JADI"];

function normalizeQuestion(question: string) {
  return question
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function sameDay(isoDate: string, date: Date) {
  const value = new Date(isoDate);
  return value.getFullYear() === date.getFullYear()
    && value.getMonth() === date.getMonth()
    && value.getDate() === date.getDate();
}

function parseFrenchDate(question: string) {
  const match = question.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (!match) return undefined;
  const [, day, month, year] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  if (Number.isNaN(date.getTime())) return undefined;
  return date;
}

function formatDate(date: Date) {
  return date.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function countBy<T>(items: T[], getKey: (item: T) => string) {
  const map = new Map<string, number>();
  for (const item of items) {
    const key = getKey(item);
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
}

function activePallets(pallets: Pallet[]) {
  return pallets.filter(isActivePallet);
}

function answerReceivedOnDate(context: AgentDataContext, date: Date): AgentAnswer {
  const received = context.pallets.filter((pallet) => sameDay(pallet.receivedAt, date));
  const bySupplier = countBy(received, (pallet) => pallet.supplier);

  return {
    title: `Réceptions du ${formatDate(date)}`,
    response: `${received.length} palette${received.length > 1 ? "s ont été réceptionnées" : " a été réceptionnée"} le ${formatDate(date)}.`,
    keyFigures: [{ label: "Palettes réceptionnées", value: received.length, tone: "neutral" }],
    method: [
      `Date recherchée détectée dans la question : ${formatDate(date)}.`,
      "Filtrage des palettes dont la date de réception correspond exactement à cette journée.",
      "Regroupement complémentaire par fournisseur pour le tableau.",
    ],
    table: bySupplier.length ? { columns: ["Fournisseur", "Palettes réceptionnées"], rows: bySupplier.map((item) => [item.label, item.value]) } : undefined,
    chart: bySupplier.length ? { title: "Réceptions par fournisseur", data: bySupplier } : undefined,
  };
}

function answerCurrentStock(context: AgentDataContext): AgentAnswer {
  const stock = activePallets(context.pallets);
  const byBay = countBy(stock, (pallet) => pallet.bay);

  return {
    title: "Palettes actuellement en stock",
    response: `${stock.length} palette${stock.length > 1 ? "s sont actuellement en stock" : " est actuellement en stock"}.`,
    keyFigures: [{ label: "Palettes actives", value: stock.length, tone: "neutral" }],
    method: [
      "Sélection des palettes dont le statut est différent de “expédiée”.",
      "Regroupement des palettes actives par travée pour visualiser la répartition.",
    ],
    table: { columns: ["Travée", "Palettes en stock"], rows: byBay.map((item) => [item.label, item.value]) },
    chart: { title: "Stock par travée", data: byBay },
  };
}

function answerLatePallets(context: AgentDataContext, hours = 24): AgentAnswer {
  const now = context.now ?? new Date();
  const late = activePallets(context.pallets).filter((pallet) => palletAgeHours(pallet, now) > hours || pallet.status === "retard");
  const byCarrier = countBy(late, (pallet) => pallet.carrier);

  return {
    title: `Retards de plus de ${hours}h`,
    response: `${late.length} palette${late.length > 1 ? "s sont en retard" : " est en retard"} de plus de ${hours}h ou marquée en statut retard.`,
    keyFigures: [
      { label: `Palettes > ${hours}h`, value: late.length, tone: late.length ? "warning" : "good" },
      { label: "Seuil orange configuré", value: `${context.thresholds.orangeThresholdHours}h`, tone: "neutral" },
      { label: "Seuil rouge configuré", value: `${context.thresholds.redThresholdHours}h`, tone: "danger" },
    ],
    method: [
      "Sélection des palettes non expédiées.",
      `Calcul de l’âge de chaque palette : date/heure actuelle - date/heure de réception.`,
      `Comptage des palettes dont l’âge dépasse ${hours}h ou dont le statut est “retard”.`,
    ],
    table: byCarrier.length ? { columns: ["Transporteur", "Palettes en retard"], rows: byCarrier.map((item) => [item.label, item.value]) } : undefined,
    chart: byCarrier.length ? { title: "Retards par transporteur", data: byCarrier } : undefined,
  };
}

function answerSupplierDisputes(context: AgentDataContext): AgentAnswer {
  const disputePalletIds = new Set(context.disputes.map((dispute) => dispute.palletId));
  const disputedPallets = context.pallets.filter((pallet) =>
    disputePalletIds.has(pallet.id) || pallet.status === "litige" || pallet.condition === "litige" || pallet.condition === "abimee",
  );
  const bySupplier = countBy(disputedPallets, (pallet) => pallet.supplier);
  const leader = bySupplier[0];

  return {
    title: "Fournisseur avec le plus de litiges",
    response: leader ? `${leader.label} est le fournisseur avec le plus de litiges (${leader.value}).` : "Aucun litige n’est présent dans les données actuelles.",
    keyFigures: [
      { label: "Litiges détectés", value: disputedPallets.length, tone: disputedPallets.length ? "danger" : "good" },
      { label: "Fournisseur le plus concerné", value: leader?.label ?? "Aucun", tone: leader ? "warning" : "good" },
    ],
    method: [
      "Lecture des litiges déclarés et des palettes en état abîmée/litige.",
      "Association de chaque litige à sa palette puis à son fournisseur.",
      "Regroupement et tri décroissant par nombre de litiges.",
    ],
    table: bySupplier.length ? { columns: ["Fournisseur", "Litiges"], rows: bySupplier.map((item) => [item.label, item.value]) } : undefined,
    chart: bySupplier.length ? { title: "Litiges par fournisseur", data: bySupplier } : undefined,
  };
}

function answerBayStock(context: AgentDataContext, bay: Bay): AgentAnswer {
  const stock = activePallets(context.pallets).filter((pallet) => pallet.bay === bay);
  const byStatus = countBy(stock, (pallet) => pallet.status);

  return {
    title: `Travée ${bay}`,
    response: `${stock.length} palette${stock.length > 1 ? "s sont présentes" : " est présente"} dans la travée ${bay}.`,
    keyFigures: [{ label: `Palettes en ${bay}`, value: stock.length, tone: "neutral" }],
    method: [
      "Sélection des palettes non expédiées.",
      `Filtrage sur la travée ${bay}.`,
      "Regroupement par statut pour détailler la situation.",
    ],
    table: byStatus.length ? { columns: ["Statut", "Nombre de palettes"], rows: byStatus.map((item) => [item.label, item.value]) } : undefined,
    chart: byStatus.length ? { title: `Statuts dans ${bay}`, data: byStatus } : undefined,
  };
}

function answerDailySummary(context: AgentDataContext): AgentAnswer {
  const now = context.now ?? new Date();
  const receivedToday = context.pallets.filter((pallet) => sameDay(pallet.receivedAt, now));
  const shipmentsToday = context.shipments.filter((shipment) => sameDay(shipment.departedAt, now));
  const shippedToday = shipmentsToday.reduce((sum, shipment) => sum + shipment.palletIds.length, 0);
  const stock = activePallets(context.pallets);
  const late = stock.filter((pallet) => palletAlertLevel(pallet, now, context.thresholds) !== "normal" || pallet.status === "retard");
  const openDisputes = context.disputes.filter((dispute) => dispute.status !== "resolu");

  return {
    title: "Résumé de l’activité du jour",
    response: `Aujourd’hui : ${receivedToday.length} palette(s) réceptionnée(s), ${shippedToday} palette(s) expédiée(s), ${stock.length} palette(s) encore en stock.`,
    keyFigures: [
      { label: "Réceptions du jour", value: receivedToday.length },
      { label: "Expéditions du jour", value: shippedToday, tone: "good" },
      { label: "Stock actuel", value: stock.length },
      { label: "Alertes retard", value: late.length, tone: late.length ? "warning" : "good" },
      { label: "Litiges ouverts", value: openDisputes.length, tone: openDisputes.length ? "danger" : "good" },
    ],
    method: [
      "Filtrage des réceptions dont la date correspond à aujourd’hui.",
      "Filtrage des expéditions dont la date de départ correspond à aujourd’hui.",
      "Calcul du stock actuel sur les palettes non expédiées.",
      "Calcul des alertes avec les seuils configurés dans Paramètres.",
    ],
    table: {
      columns: ["Indicateur", "Valeur"],
      rows: [
        ["Réceptions", receivedToday.length],
        ["Expéditions", shippedToday],
        ["Stock", stock.length],
        ["Retards/alertes", late.length],
        ["Litiges ouverts", openDisputes.length],
      ],
    },
    chart: {
      title: "Activité du jour",
      data: [
        { label: "Réceptions", value: receivedToday.length },
        { label: "Expéditions", value: shippedToday },
        { label: "Stock", value: stock.length },
        { label: "Retards", value: late.length },
        { label: "Litiges", value: openDisputes.length },
      ],
    },
  };
}

function answerSupplierComparison(context: AgentDataContext): AgentAnswer {
  const receivedBySupplier = countBy(context.pallets, (pallet) => pallet.supplier);
  const shippedPalletIds = new Set(context.shipments.flatMap((shipment) => shipment.palletIds));
  const shippedBySupplier = countBy(context.pallets.filter((pallet) => shippedPalletIds.has(pallet.id)), (pallet) => pallet.supplier);
  const suppliers = Array.from(new Set([...receivedBySupplier.map((item) => item.label), ...shippedBySupplier.map((item) => item.label)])).sort();
  const rows = suppliers.map((supplier) => {
    const received = receivedBySupplier.find((item) => item.label === supplier)?.value ?? 0;
    const shipped = shippedBySupplier.find((item) => item.label === supplier)?.value ?? 0;
    return [supplier, received, shipped, received - shipped];
  });

  return {
    title: "Comparaison réceptions / expéditions par fournisseur",
    response: "Voici la comparaison entre les palettes réceptionnées et expédiées, regroupée par fournisseur.",
    keyFigures: [
      { label: "Fournisseurs analysés", value: suppliers.length },
      { label: "Palettes réceptionnées", value: context.pallets.length },
      { label: "Palettes expédiées", value: shippedPalletIds.size, tone: "good" },
    ],
    method: [
      "Regroupement de toutes les palettes par fournisseur pour les réceptions.",
      "Lecture des IDs palettes présents dans les expéditions.",
      "Association des palettes expédiées à leur fournisseur puis calcul de l’écart.",
    ],
    table: { columns: ["Fournisseur", "Réceptions", "Expéditions", "Écart"], rows },
    chart: { title: "Réceptions par fournisseur", data: receivedBySupplier },
  };
}

function answerCarrierDelays(context: AgentDataContext): AgentAnswer {
  const now = context.now ?? new Date();
  const delayed = activePallets(context.pallets).filter((pallet) => pallet.status === "retard" || palletAlertLevel(pallet, now, context.thresholds) !== "normal");
  const byCarrier = countBy(delayed, (pallet) => pallet.carrier);

  return {
    title: "Transporteurs avec le plus de retards",
    response: byCarrier.length ? `${byCarrier[0].label} est le transporteur le plus concerné par les retards (${byCarrier[0].value}).` : "Aucun retard transporteur n’est détecté dans les données actuelles.",
    keyFigures: [
      { label: "Palettes en retard", value: delayed.length, tone: delayed.length ? "warning" : "good" },
      { label: "Transporteur le plus concerné", value: byCarrier[0]?.label ?? "Aucun" },
    ],
    method: [
      "Sélection des palettes non expédiées.",
      "Détection des palettes en statut retard ou dépassant les seuils configurés.",
      "Regroupement par transporteur puis tri décroissant.",
    ],
    table: byCarrier.length ? { columns: ["Transporteur", "Retards"], rows: byCarrier.map((item) => [item.label, item.value]) } : undefined,
    chart: byCarrier.length ? { title: "Retards par transporteur", data: byCarrier } : undefined,
  };
}

function answerFallback(context: AgentDataContext): AgentAnswer {
  const stock = activePallets(context.pallets).length;
  const disputes = context.disputes.filter((dispute) => dispute.status !== "resolu").length;

  return {
    title: "Analyse locale disponible",
    response: "Je n’ai pas reconnu précisément la question, mais je peux répondre aux questions sur le stock, les réceptions, les retards, les travées, les fournisseurs, les litiges et les transporteurs.",
    keyFigures: [
      { label: "Palettes totales", value: context.pallets.length },
      { label: "Palettes en stock", value: stock },
      { label: "Litiges ouverts", value: disputes, tone: disputes ? "danger" : "good" },
    ],
    method: [
      "Analyse locale, sans API externe.",
      "Données lues depuis le provider applicatif alimenté par Supabase ou par le stockage local de secours.",
      "Essayez une suggestion de question rapide pour obtenir un calcul ciblé.",
    ],
  };
}

export function answerCrossDockQuestion(question: string, context: AgentDataContext): AgentAnswer {
  const normalized = normalizeQuestion(question);
  const date = parseFrenchDate(question);
  const bay = bayValues.find((value) => normalized.includes(value.toLowerCase()));
  const hoursMatch = normalized.match(/plus de\s+(\d+)\s*h|(\d+)\s*heures?/);
  const hours = Number(hoursMatch?.[1] ?? hoursMatch?.[2] ?? 24);

  if ((normalized.includes("reception") || normalized.includes("recu") || normalized.includes("recues")) && date) {
    return answerReceivedOnDate(context, date);
  }

  if (normalized.includes("activite") || normalized.includes("resume") || normalized.includes("aujourd")) {
    return answerDailySummary(context);
  }

  if (normalized.includes("compare") || (normalized.includes("reception") && normalized.includes("expedition") && normalized.includes("fournisseur"))) {
    return answerSupplierComparison(context);
  }

  if (normalized.includes("transporteur") && (normalized.includes("retard") || normalized.includes("plus"))) {
    return answerCarrierDelays(context);
  }

  if (normalized.includes("fournisseur") && (normalized.includes("litige") || normalized.includes("abime"))) {
    return answerSupplierDisputes(context);
  }

  if (bay) {
    return answerBayStock(context, bay);
  }

  if (normalized.includes("retard") || normalized.includes("24h") || normalized.includes("48h")) {
    return answerLatePallets(context, Number.isFinite(hours) ? hours : 24);
  }

  if (normalized.includes("stock") || normalized.includes("actuellement")) {
    return answerCurrentStock(context);
  }

  return answerFallback(context);
}
