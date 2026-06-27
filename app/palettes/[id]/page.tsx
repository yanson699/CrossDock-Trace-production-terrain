"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertTriangle, ArrowLeft, Boxes, CalendarClock, ClipboardList, MapPinned, QrCode, ScanLine, Truck } from "lucide-react";
import { PalletAlertBadge } from "@/components/operations-widgets";
import { Card, PageHeading, StatusBadge } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import { getPalletShipment, palletAgeHours } from "@/lib/pallet-insights";
import { conditionLabels } from "@/lib/types";
import { useTraceability } from "@/providers/traceability-provider";

export default function PalletTrackingPage() {
  const params = useParams<{ id: string }>();
  const key = decodeURIComponent(params.id ?? "");
  const { pallets, shipments, disputes, receptions, expeditions } = useTraceability();
  const pallet = pallets.find((item) => item.id === key || item.code.toLowerCase() === key.toLowerCase());

  if (!pallet) {
    return (
      <div className="grid gap-6">
        <PageHeading eyebrow="Suivi palette" title="Palette introuvable" description="Aucune palette ne correspond à cet identifiant ou à ce QR code." />
        <Card className="grid place-items-center p-10 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400"><QrCode className="h-6 w-6" /></span>
          <h2 className="mt-4 font-bold text-ink">Identifiant non reconnu</h2>
          <p className="mt-1 max-w-md text-sm text-slate-500">Vérifiez le code palette, le numéro du QR ou revenez au scan pour recommencer.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link href="/scan" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white"><ScanLine className="h-4 w-4" />Scanner</Link>
            <Link href="/stock" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700"><ArrowLeft className="h-4 w-4" />Retour stock</Link>
          </div>
        </Card>
      </div>
    );
  }

  const palletDisputes = disputes.filter((dispute) => dispute.palletId === pallet.id);
  const shipment = getPalletShipment(pallet, shipments);
  const reception = receptions.find((item) => item.id === pallet.receptionId);
  const expedition = expeditions.find((item) => item.id === pallet.expeditionId);
  const movements = [
    {
      date: pallet.receivedAt,
      icon: ClipboardList,
      title: `Créée / Réception ${pallet.receptionNumber ?? reception?.number ?? ""}`,
      description: `${pallet.supplier} · ${pallet.articleReference} · ${pallet.deliveryNote} · ${pallet.carrier}`,
      color: "text-blue-600 bg-blue-50",
    },
    {
      date: pallet.receivedAt,
      icon: MapPinned,
      title: `Mise en travée ${pallet.bay}`,
      description: `Référence ${pallet.articleReference} · ${pallet.quantity} unités`,
      color: "text-violet-600 bg-violet-50",
    },
    ...palletDisputes.map((dispute) => ({
      date: dispute.createdAt,
      icon: AlertTriangle,
      title: `Litige ${dispute.status}`,
      description: `${dispute.type} · ${dispute.description}`,
      color: "text-red-600 bg-red-50",
    })),
    ...(shipment ? [{
      date: shipment.departedAt,
      icon: Truck,
      title: `Expédition ${pallet.expeditionNumber ?? expedition?.number ?? ""}`,
      description: `${shipment.destination} · BL ${shipment.deliveryNote ?? "—"} · tournée ${shipment.tourNumber} · ${shipment.carrier}`,
      color: "text-emerald-600 bg-emerald-50",
    }] : []),
  ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  return (
    <div className="grid gap-6">
      <PageHeading
        eyebrow="Suivi palette"
        title={pallet.code}
        description="Traçabilité complète de la réception à l’expédition, avec mouvements et litiges."
        action={(
          <div className="flex flex-wrap gap-2">
            <Link href="/stock" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700">
              <ArrowLeft className="h-4 w-4" />
              Stock
            </Link>
            <Link href="/scan" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white">
              <ScanLine className="h-4 w-4" />
              Scanner
            </Link>
          </div>
        )}
      />

      <div className="grid gap-4 lg:grid-cols-[1.2fr_.8fr]">
        <Card className="p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-slate-100 text-slate-500">
                <Boxes className="h-7 w-7" />
              </span>
              <div>
                <h2 className="text-xl font-black text-ink">{pallet.code}</h2>
                <p className="mt-1 text-sm text-slate-500">{pallet.supplier} · {pallet.articleReference}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <StatusBadge status={pallet.status} />
                  <PalletAlertBadge pallet={pallet} />
                </div>
              </div>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 text-center">
              <p className="text-xs font-bold uppercase tracking-[.14em] text-slate-400">Travée</p>
              <p className="mt-1 text-3xl font-black text-ink">{pallet.bay}</p>
            </div>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Info label="Créée" value={formatDateTime(pallet.createdAt ?? pallet.receivedAt)} />
            <Info label="Réception" value={`${pallet.receptionNumber ?? reception?.number ?? "—"} · ${formatDateTime(pallet.receivedAt)}`} />
            <Info label="Temps sur site" value={`${palletAgeHours(pallet)}h`} />
            <Info label="N° BL" value={pallet.deliveryNote} />
            <Info label="Transporteur" value={pallet.carrier} />
            <Info label="Quantité" value={`${pallet.quantity} unités`} />
            <Info label="État palette" value={conditionLabels[pallet.condition]} />
            <Info label="Expédition" value={pallet.shippedAt ? `${pallet.expeditionNumber ?? expedition?.number ?? "—"} · ${formatDateTime(pallet.shippedAt)}` : "Non expédiée"} />
            <Info label="Destination / BL" value={shipment ? `${shipment.destination} · ${shipment.deliveryNote ?? "—"}` : "—"} />
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-navy text-white"><QrCode className="h-5 w-5" /></span>
            <div>
              <h2 className="font-bold text-ink">Identité QR</h2>
              <p className="text-xs text-slate-400">À encoder sur l’étiquette palette</p>
            </div>
          </div>
          <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-[.12em] text-slate-400">Contenu QR</p>
            <p className="mt-2 break-all rounded-xl bg-white p-3 font-mono text-sm font-bold text-ink">/palettes/{pallet.id}</p>
            <p className="mt-3 text-sm text-slate-500">Le scanner accepte aussi le code direct <span className="font-bold text-ink">{pallet.code}</span>.</p>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_.8fr]">
        <Card className="p-5">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-orange-50 text-orange-600"><CalendarClock className="h-5 w-5" /></span>
            <div>
              <h2 className="font-bold text-ink">Historique des mouvements</h2>
              <p className="text-xs text-slate-400">Réception, travée, litiges et expédition</p>
            </div>
          </div>

          <div className="mt-5 grid gap-4">
            {movements.map((movement, index) => {
              const Icon = movement.icon;
              return (
                <div key={`${movement.title}-${movement.date}-${index}`} className="relative flex gap-3">
                  {index < movements.length - 1 && <span className="absolute left-5 top-11 h-[calc(100%-1.8rem)] w-px bg-slate-200" />}
                  <span className={`relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-xl ${movement.color}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 rounded-2xl bg-slate-50 p-3">
                    <p className="text-sm font-bold text-ink">{movement.title}</p>
                    <p className="mt-0.5 text-xs font-semibold text-slate-400">{formatDateTime(movement.date)}</p>
                    <p className="mt-2 text-sm text-slate-600">{movement.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="border-b border-slate-100 p-5">
            <h2 className="font-bold text-ink">Litiges éventuels</h2>
            <p className="mt-1 text-xs text-slate-400">Photos et constats associés à la palette.</p>
          </div>
          <div className="grid gap-4 p-4">
            {palletDisputes.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-sm text-slate-500">
                Aucun litige déclaré pour cette palette.
              </div>
            )}
            {palletDisputes.map((dispute) => (
              <article key={dispute.id} className="overflow-hidden rounded-2xl border border-red-100 bg-red-50/40">
                {dispute.photo && <img src={dispute.photo} alt={`Photo du litige ${dispute.type}`} className="h-44 w-full object-cover" />}
                <div className="p-4">
                  <p className="text-sm font-bold text-red-700">{dispute.type}</p>
                  <p className="mt-1 text-xs font-semibold text-slate-400">{formatDateTime(dispute.createdAt)} · {dispute.status}</p>
                  <p className="mt-2 text-sm text-slate-700">{dispute.description}</p>
                </div>
              </article>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-3">
      <p className="text-xs font-semibold text-slate-400">{label}</p>
      <p className="mt-1 break-words text-sm font-bold text-ink">{value}</p>
    </div>
  );
}
