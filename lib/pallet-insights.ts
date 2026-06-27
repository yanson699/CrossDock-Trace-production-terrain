import type { Bay, Dispute, Pallet, Shipment } from "./types";

export type AlertLevel = "normal" | "orange" | "red";

export interface AlertThresholds {
  orangeThresholdHours: number;
  redThresholdHours: number;
}

export const bayOrder: Bay[] = ["JAPA", "JAPL", "JADI"];
export const defaultAlertThresholds: AlertThresholds = { orangeThresholdHours: 24, redThresholdHours: 48 };

export const isActivePallet = (pallet: Pallet) =>
  pallet.status !== "expediee"
  && pallet.status !== "annulee"
  && pallet.status !== "ajout_manuel_hors_stock"
  && !pallet.manualOutOfStock;

export function palletAgeHours(pallet: Pallet, now = new Date()) {
  return Math.max(0, Math.floor((now.getTime() - new Date(pallet.receivedAt).getTime()) / 36e5));
}

export function palletAlertLevel(pallet: Pallet, now = new Date(), thresholds = defaultAlertThresholds): AlertLevel {
  if (!isActivePallet(pallet)) return "normal";
  const age = palletAgeHours(pallet, now);
  if (age >= thresholds.redThresholdHours) return "red";
  if (age >= thresholds.orangeThresholdHours) return "orange";
  return "normal";
}

export function palletAlertLabel(pallet: Pallet, now = new Date(), thresholds = defaultAlertThresholds) {
  const age = palletAgeHours(pallet, now);
  const level = palletAlertLevel(pallet, now, thresholds);
  if (level === "red") return `Rouge · ${age}h sur site`;
  if (level === "orange") return `Orange · ${age}h sur site`;
  return `${age}h sur site`;
}

export function filterPalletsQuickly(pallets: Pallet[], query: string) {
  const term = query.trim().toLowerCase();
  if (!term) return pallets;
  return pallets.filter((pallet) =>
    [pallet.code, pallet.deliveryNote, pallet.supplier, pallet.articleReference, ...(pallet.items ?? []).map((item) => item.reference), pallet.carrier, pallet.receptionNumber ?? "", pallet.expeditionNumber ?? ""]
      .some((value) => value.toLowerCase().includes(term)),
  );
}

export function getBayMetrics(pallets: Pallet[], now = new Date(), thresholds = defaultAlertThresholds) {
  const active = pallets.filter(isActivePallet);
  const maxCount = Math.max(1, ...bayOrder.map((bay) => active.filter((pallet) => pallet.bay === bay).length));

  return bayOrder.map((bay) => {
    const bayPallets = active.filter((pallet) => pallet.bay === bay);
    const orange = bayPallets.filter((pallet) => palletAlertLevel(pallet, now, thresholds) === "orange").length;
    const red = bayPallets.filter((pallet) => palletAlertLevel(pallet, now, thresholds) === "red").length;

    return {
      bay,
      count: bayPallets.length,
      orange,
      red,
      fill: Math.max(12, Math.round((bayPallets.length / maxCount) * 100)),
    };
  });
}

export function getCarrierPerformance(pallets: Pallet[], disputes: Dispute[], now = new Date(), thresholds = defaultAlertThresholds) {
  const disputePalletIds = new Set(disputes.map((dispute) => dispute.palletId));
  const carriers = new Map<string, { carrier: string; received: number; delays: number; disputes: number }>();

  for (const pallet of pallets) {
    const current = carriers.get(pallet.carrier) ?? { carrier: pallet.carrier, received: 0, delays: 0, disputes: 0 };
    current.received += 1;
    if (pallet.status === "retard" || palletAlertLevel(pallet, now, thresholds) !== "normal") current.delays += 1;
    if (pallet.status === "litige" || pallet.condition === "litige" || pallet.condition === "abimee" || disputePalletIds.has(pallet.id)) current.disputes += 1;
    carriers.set(pallet.carrier, current);
  }

  return Array.from(carriers.values())
    .map((item) => ({
      ...item,
      score: Math.max(0, Math.round(100 - ((item.delays + item.disputes * 1.5) / Math.max(1, item.received)) * 100)),
    }))
    .sort((a, b) => b.received - a.received || a.carrier.localeCompare(b.carrier));
}

export function getPalletShipment(pallet: Pallet, shipments: Shipment[]) {
  return shipments.find((shipment) => shipment.palletIds.includes(pallet.id));
}
