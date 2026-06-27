"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRight, Boxes, CircleAlert, Clock3, PackageCheck, Plus, TrendingUp, Truck } from "lucide-react";
import { BayMap, CarrierPerformance, FieldOperatorBanner, PalletAlertBadge, QuickPalletSearch } from "@/components/operations-widgets";
import { Card, PageHeading, StatusBadge } from "@/components/ui";
import { formatDateTime, isToday } from "@/lib/format";
import { palletAlertLevel } from "@/lib/pallet-insights";
import { useSettings } from "@/providers/settings-provider";
import { useTraceability } from "@/providers/traceability-provider";

export default function DashboardPage() {
  const { pallets, shipments, disputes, receptions, expeditions } = useTraceability();
  const { settings } = useSettings();
  const activeUser = settings.users.testProfiles.find((profile) => profile.id === settings.users.activeTestUserId) ?? settings.users.testProfiles[0];
  const today = new Date();
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  startOfWeek.setHours(0, 0, 0, 0);
  const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const validReceptions = receptions.filter((item) => item.status === "validee");
  const validExpeditions = expeditions.filter((item) => item.status === "validee");
  const receivedToday = pallets.filter((pallet) => pallet.status !== "annulee" && isToday(pallet.receivedAt)).length;
  const shippedToday = shipments.filter((shipment) => shipment.status !== "annulee" && isToday(shipment.departedAt)).reduce((sum, shipment) => sum + shipment.palletIds.length, 0);
  const remaining = pallets.filter((pallet) => pallet.status !== "expediee" && pallet.status !== "annulee").length;
  const receptionsToday = validReceptions.filter((item) => item.validatedAt && isToday(item.validatedAt)).length;
  const expeditionsToday = validExpeditions.filter((item) => item.validatedAt && isToday(item.validatedAt)).length;
  const weekPallets = pallets.filter((pallet) => pallet.status !== "annulee" && new Date(pallet.receivedAt) >= startOfWeek).length;
  const monthPallets = pallets.filter((pallet) => pallet.status !== "annulee" && new Date(pallet.receivedAt) >= startOfMonth).length;
  const late = pallets.filter((pallet) => pallet.status === "retard" || palletAlertLevel(pallet, new Date(), settings.crossDock) !== "normal").length;
  const openDisputes = disputes.filter((dispute) => dispute.status !== "resolu").length;
  const ready = pallets.filter((pallet) => pallet.status === "prete").length;
  const recent = pallets.slice(0, 6);

  const kpis = [
    { label: "Palettes reçues aujourd’hui", value: receivedToday, icon: PackageCheck, color: "bg-blue-50 text-blue-600", note: `${receptionsToday} réception(s)` },
    { label: "Palettes expédiées aujourd’hui", value: shippedToday, icon: Truck, color: "bg-emerald-50 text-emerald-600", note: `${expeditionsToday} expédition(s)` },
    { label: "Palettes restantes", value: remaining, icon: Boxes, color: "bg-violet-50 text-violet-600", note: `${ready} prêtes au départ` },
    { label: "Cette semaine", value: weekPallets, icon: Clock3, color: "bg-orange-50 text-orange-600", note: "palettes reçues" },
    { label: "Ce mois", value: monthPallets, icon: CircleAlert, color: "bg-red-50 text-red-600", note: `${openDisputes} litige(s)` },
  ];

  const max = Math.max(1, ...[14, 18, 12, 22, 17, receivedToday || 1, 8]);
  const chart = [
    { day: "Lun", value: 14 },
    { day: "Mar", value: 18 },
    { day: "Mer", value: 12 },
    { day: "Jeu", value: 22 },
    { day: "Ven", value: 17 },
    { day: "Auj.", value: receivedToday },
    { day: "Dem", value: 8 },
  ];

  return (
    <div className="grid gap-7">
      <PageHeading
        eyebrow="Pilotage du flux"
        title={`Bonjour, ${activeUser?.name ?? settings.site.siteName}`}
        description="Voici la situation du cross-dock en temps réel, avec alertes d’attente, occupation des travées et recherche palette."
        action={(
          <Link href="/receptions/nouvelle" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600">
            <Plus className="h-4 w-4" />
            Nouvelle réception
          </Link>
        )}
      />

      <FieldOperatorBanner />

      <QuickPalletSearch pallets={pallets} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5 lg:gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label} className="p-4 sm:p-5">
              <div className="flex items-start justify-between gap-2">
                <span className={`grid h-10 w-10 place-items-center rounded-xl ${kpi.color}`}>
                  <Icon className="h-5 w-5" />
                </span>
                {kpi.note.startsWith("+") && (
                  <span className="hidden items-center gap-1 text-[10px] font-semibold text-emerald-600 sm:flex">
                    <TrendingUp className="h-3 w-3" />
                    12%
                  </span>
                )}
              </div>
              <p className="mt-4 text-2xl font-bold text-ink sm:text-3xl">{kpi.value}</p>
              <p className="mt-1 text-xs font-semibold text-slate-600 sm:text-sm">{kpi.label}</p>
              <p className="mt-1 hidden text-[11px] text-slate-400 sm:block">{kpi.note}</p>
            </Card>
          );
        })}
      </div>

      <BayMap pallets={pallets} />

      <div className="grid gap-5 xl:grid-cols-[1.35fr_.85fr]">
        <Card>
          <div className="flex items-center justify-between border-b border-slate-100 p-5">
            <div>
              <h2 className="font-bold text-ink">Activité des réceptions</h2>
              <p className="mt-1 text-xs text-slate-400">Palettes reçues sur les 7 derniers jours</p>
            </div>
            <span className="rounded-lg bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">7 jours</span>
          </div>
          <div className="px-5 pb-5 pt-7">
            <div className="flex h-48 items-end gap-3 sm:gap-5">
              {chart.map((item, index) => (
                <div key={`${item.day}-${index}`} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                  <span className="text-[10px] font-bold text-slate-500">{item.value}</span>
                  <div className={`w-full max-w-12 rounded-t-lg ${item.day === "Auj." ? "bg-orange-500" : "bg-slate-200"}`} style={{ height: `${Math.max(5, (item.value / max) * 82)}%` }} />
                  <span className={`text-[10px] font-medium sm:text-xs ${item.day === "Auj." ? "text-orange-600" : "text-slate-400"}`}>{item.day}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <div className="grid gap-5">
          <Card>
            <div className="border-b border-slate-100 p-5">
              <h2 className="font-bold text-ink">Points d’attention</h2>
              <p className="mt-1 text-xs text-slate-400">Éléments nécessitant une action</p>
            </div>
            <div className="grid gap-3 p-4">
              <Link href="/stock?status=retard" className="group flex items-center gap-3 rounded-xl border border-orange-100 bg-orange-50/60 p-3.5">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-orange-600"><Clock3 className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">{late} palette en alerte délai</p>
                  <p className="truncate text-xs text-slate-500">Orange après 24h, rouge après 48h</p>
                </div>
                <ArrowRight className="h-4 w-4 text-orange-400 transition group-hover:translate-x-0.5" />
              </Link>
              <Link href="/litiges" className="group flex items-center gap-3 rounded-xl border border-red-100 bg-red-50/60 p-3.5">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-red-600"><AlertTriangle className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">{openDisputes} litige ouvert</p>
                  <p className="truncate text-xs text-slate-500">Photo et constat disponibles</p>
                </div>
                <ArrowRight className="h-4 w-4 text-red-400 transition group-hover:translate-x-0.5" />
              </Link>
              <Link href="/expeditions/nouvelle" className="group flex items-center gap-3 rounded-xl border border-emerald-100 bg-emerald-50/60 p-3.5">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-emerald-600"><Truck className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">{remaining} palette(s) disponible(s) pour expédition</p>
                  <p className="truncate text-xs text-slate-500">Créer une expédition à partir du stock réel</p>
                </div>
                <ArrowRight className="h-4 w-4 text-emerald-400 transition group-hover:translate-x-0.5" />
              </Link>
            </div>
          </Card>

          <CarrierPerformance pallets={pallets} disputes={disputes} />
        </div>
      </div>

      <Card>
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <div>
            <h2 className="font-bold text-ink">Dernières réceptions</h2>
            <p className="mt-1 text-xs text-slate-400">Cliquez une palette pour ouvrir son suivi complet</p>
          </div>
          <Link href="/stock" className="text-xs font-semibold text-orange-600 hover:text-orange-700">Voir tout</Link>
        </div>
        <div className="divide-y divide-slate-100">
          {recent.map((pallet) => (
            <Link key={pallet.id} href={`/palettes/${pallet.id}`} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-slate-50 sm:px-5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500"><Boxes className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-semibold text-ink">{pallet.supplier}</p>
                  <span className="hidden text-xs text-slate-300 sm:inline">•</span>
                  <span className="hidden text-xs text-slate-500 sm:inline">{pallet.code}</span>
                </div>
                <p className="mt-0.5 truncate text-xs text-slate-400">{pallet.articleReference} · {pallet.bay} · {formatDateTime(pallet.receivedAt)}</p>
              </div>
              <div className="hidden sm:block"><PalletAlertBadge pallet={pallet} compact /></div>
              <StatusBadge status={pallet.status} />
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
}
