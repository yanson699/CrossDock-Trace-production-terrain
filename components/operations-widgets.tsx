"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Boxes, MapPinned, QrCode, Search, ShieldAlert, TimerReset, Truck } from "lucide-react";
import { Card, Input } from "@/components/ui";
import {
  type AlertLevel,
  filterPalletsQuickly,
  getBayMetrics,
  getCarrierPerformance,
  palletAlertLabel,
  palletAlertLevel,
} from "@/lib/pallet-insights";
import type { Dispute, Pallet } from "@/lib/types";
import { useSettings } from "@/providers/settings-provider";

const alertStyles: Record<AlertLevel, string> = {
  normal: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  orange: "bg-orange-50 text-orange-700 ring-orange-100",
  red: "bg-red-50 text-red-700 ring-red-100",
};

function useNow(refreshEveryMs = 60_000) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), refreshEveryMs);
    return () => window.clearInterval(timer);
  }, [refreshEveryMs]);

  return now;
}

export function PalletAlertBadge({ pallet, compact = false }: { pallet: Pallet; compact?: boolean }) {
  const now = useNow();
  const { settings } = useSettings();
  const thresholds = settings.crossDock;
  const level = palletAlertLevel(pallet, now, thresholds);
  const label = palletAlertLabel(pallet, now, thresholds);

  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${alertStyles[level]}`}>
      <TimerReset className="h-3.5 w-3.5" />
      {compact && level === "normal" ? "OK" : label}
    </span>
  );
}

export function BayMap({ pallets }: { pallets: Pallet[] }) {
  const now = useNow();
  const { settings } = useSettings();
  const thresholds = settings.crossDock;
  const metrics = useMemo(() => getBayMetrics(pallets, now, thresholds), [pallets, now, thresholds]);

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-2 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-bold text-ink">Carte graphique des travées</h2>
          <p className="mt-1 text-xs text-slate-400">Occupation en temps réel des zones JAPA, JAPL et JADI.</p>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
          Live
        </span>
      </div>

      <div className="grid gap-4 p-4 md:grid-cols-3">
        {metrics.map((item) => {
          const riskClass = item.red > 0 ? "border-red-200 bg-red-50/70" : item.orange > 0 ? "border-orange-200 bg-orange-50/70" : "border-slate-200 bg-slate-50";
          const fillClass = item.red > 0 ? "bg-red-500" : item.orange > 0 ? "bg-orange-500" : "bg-emerald-500";

          return (
            <Link key={item.bay} href={`/stock?bay=${item.bay}`} className={`group rounded-2xl border p-4 transition hover:-translate-y-0.5 hover:shadow-lg ${riskClass}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[.14em] text-slate-400">Travée</p>
                  <h3 className="mt-1 text-2xl font-black tracking-tight text-ink">{item.bay}</h3>
                </div>
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-slate-600 shadow-sm">
                  <MapPinned className="h-5 w-5" />
                </span>
              </div>

              <div className="mt-5 overflow-hidden rounded-2xl bg-white p-3 ring-1 ring-slate-200/80">
                <div className="relative h-24 rounded-xl bg-slate-100">
                  <div className={`absolute inset-x-0 bottom-0 rounded-xl transition-all ${fillClass}`} style={{ height: `${item.fill}%` }} />
                  <div className="absolute inset-0 grid place-items-center">
                    <span className="rounded-full bg-white/90 px-4 py-2 text-3xl font-black text-ink shadow-sm">{item.count}</span>
                  </div>
                </div>
                <p className="mt-2 text-center text-xs font-semibold text-slate-500">palettes présentes</p>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
                <span className="rounded-full bg-white px-2.5 py-1 text-slate-600 ring-1 ring-slate-200">Orange: {item.orange}</span>
                <span className="rounded-full bg-white px-2.5 py-1 text-red-600 ring-1 ring-red-100">Rouge: {item.red}</span>
              </div>

              <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-orange-600">
                Voir les palettes <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
              </p>
            </Link>
          );
        })}
      </div>
    </Card>
  );
}

export function QuickPalletSearch({ pallets, title = "Recherche rapide" }: { pallets: Pallet[]; title?: string }) {
  const [query, setQuery] = useState("");
  const results = useMemo(() => {
    const source = filterPalletsQuickly(pallets, query);
    return source.filter((pallet) => pallet.status !== "expediee" && pallet.status !== "annulee").slice(0, 6);
  }, [pallets, query]);

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-bold text-ink">{title}</h2>
          <p className="mt-1 text-xs text-slate-400">Identifiant palette, numéro BL, fournisseur ou référence article.</p>
        </div>
        <Link href="/scan" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-navy px-4 text-sm font-semibold text-white">
          <QrCode className="h-4 w-4" />
          Scanner QR
        </Link>
      </div>

      <div className="relative mt-4">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ex. identifiant palette, numéro BL, fournisseur, référence…" className="min-h-14 pl-10 text-base" />
      </div>

      <div className="mt-4 grid gap-2">
        {results.map((pallet) => (
          <Link key={pallet.id} href={`/palettes/${pallet.id}`} className="group flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 transition hover:border-orange-200 hover:bg-orange-50/60">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-slate-500 shadow-sm">
              <Boxes className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-ink">{pallet.code} · {pallet.supplier}</p>
              <p className="mt-0.5 truncate text-xs text-slate-500">{pallet.deliveryNote} · {pallet.articleReference} · {pallet.bay}</p>
            </div>
            <PalletAlertBadge pallet={pallet} compact />
            <ArrowRight className="hidden h-4 w-4 text-orange-500 transition group-hover:translate-x-0.5 sm:block" />
          </Link>
        ))}

        {results.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500">
            Aucune palette active ne correspond à cette recherche.
          </div>
        )}
      </div>
    </Card>
  );
}

export function CarrierPerformance({ pallets, disputes }: { pallets: Pallet[]; disputes: Dispute[] }) {
  const now = useNow();
  const { settings } = useSettings();
  const thresholds = settings.crossDock;
  const carriers = useMemo(() => getCarrierPerformance(pallets, disputes, now, thresholds), [pallets, disputes, now, thresholds]);

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-slate-100 p-5">
        <h2 className="font-bold text-ink">Performance transporteur</h2>
        <p className="mt-1 text-xs text-slate-400">Palettes reçues, retards détectés et litiges par transporteur.</p>
      </div>

      <div className="grid gap-3 p-4">
        {carriers.slice(0, 5).map((carrier) => {
          const scoreClass = carrier.score >= 80 ? "text-emerald-600 bg-emerald-50" : carrier.score >= 55 ? "text-orange-600 bg-orange-50" : "text-red-600 bg-red-50";

          return (
            <div key={carrier.carrier} className="rounded-2xl border border-slate-100 p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500">
                    <Truck className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ink">{carrier.carrier}</p>
                    <p className="text-xs text-slate-400">Score opérationnel</p>
                  </div>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-black ${scoreClass}`}>{carrier.score}%</span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl bg-slate-50 p-2">
                  <p className="text-lg font-black text-ink">{carrier.received}</p>
                  <p className="text-slate-400">reçues</p>
                </div>
                <div className="rounded-xl bg-orange-50 p-2">
                  <p className="text-lg font-black text-orange-600">{carrier.delays}</p>
                  <p className="text-orange-500">retards</p>
                </div>
                <div className="rounded-xl bg-red-50 p-2">
                  <p className="text-lg font-black text-red-600">{carrier.disputes}</p>
                  <p className="text-red-500">litiges</p>
                </div>
              </div>
            </div>
          );
        })}

        {carriers.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500">
            Aucun transporteur à afficher.
          </div>
        )}
      </div>
    </Card>
  );
}

export function FieldOperatorBanner() {
  return (
    <div className="rounded-2xl border border-orange-100 bg-orange-50 p-4 sm:hidden">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-orange-600">
          <ShieldAlert className="h-5 w-5" />
        </span>
        <div>
          <p className="font-bold text-ink">Mode terrain actif</p>
          <p className="mt-1 text-sm text-slate-600">Boutons larges, recherche rapide et scan QR accessibles au pouce.</p>
        </div>
      </div>
    </div>
  );
}
