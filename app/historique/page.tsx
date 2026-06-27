"use client";

import { useMemo, useState } from "react";
import { Boxes, Download, FileClock, Search } from "lucide-react";
import { Button, Card, Input, PageHeading, Select, StatusBadge } from "@/components/ui";
import { downloadTraceabilityExcel } from "@/lib/export-excel";
import { downloadPalletsCsv } from "@/lib/export-csv";
import { formatFullDate } from "@/lib/format";
import { operationStatusLabels } from "@/lib/operation-model";
import { statusLabels } from "@/lib/types";
import { useSettings } from "@/providers/settings-provider";
import { useTraceability } from "@/providers/traceability-provider";

export default function HistoryPage() {
  const { pallets, receptions, expeditions, auditLogs, addAuditLog, cancelReception, cancelExpedition } = useTraceability();
  const { settings } = useSettings();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [supplier, setSupplier] = useState("");
  const [carrier, setCarrier] = useState("");
  const [bay, setBay] = useState("");
  const [operationStatus, setOperationStatus] = useState("");
  const exportLabel = settings.exports.format === "excel" ? "Exporter Excel" : "Exporter CSV";
  const suppliers = [...new Set(pallets.map((pallet) => pallet.supplier))].sort();
  const carriers = [...new Set(pallets.map((pallet) => pallet.carrier))].sort();

  const filtered = useMemo(() => pallets.filter((pallet) => {
    const term = search.toLowerCase();
    const date = pallet.receivedAt.slice(0, 10);

    return (!term || [pallet.code, pallet.supplier, pallet.articleReference, pallet.deliveryNote, pallet.carrier, pallet.receptionNumber ?? "", pallet.expeditionNumber ?? ""].some((value) => value.toLowerCase().includes(term)))
      && (!status || pallet.status === status)
      && (!supplier || pallet.supplier === supplier)
      && (!carrier || pallet.carrier === carrier)
      && (!bay || pallet.bay === bay)
      && (!dateFrom || date >= dateFrom)
      && (!dateTo || date <= dateTo);
  }), [pallets, search, status, supplier, carrier, bay, dateFrom, dateTo]);

  const filteredReceptions = useMemo(() => receptions.filter((reception) => {
    const term = search.toLowerCase();
    const date = (reception.validatedAt ?? reception.createdAt).slice(0, 10);
    return (!term || [reception.number, reception.deliveryNote, reception.carrier, ...reception.suppliers.flatMap((item) => [item.supplier, ...item.references.map((reference) => reference.reference)])].some((value) => value.toLowerCase().includes(term)))
      && (!operationStatus || reception.status === operationStatus)
      && (!carrier || reception.carrier === carrier)
      && (!bay || reception.bay === bay)
      && (!dateFrom || date >= dateFrom)
      && (!dateTo || date <= dateTo);
  }), [bay, carrier, dateFrom, dateTo, operationStatus, receptions, search]);

  const filteredExpeditions = useMemo(() => expeditions.filter((expedition) => {
    const term = search.toLowerCase();
    const date = (expedition.validatedAt ?? expedition.createdAt).slice(0, 10);
    return (!term || [expedition.number, expedition.deliveryNote, expedition.carrier, expedition.destination, ...expedition.suppliers.flatMap((item) => [item.supplier, ...item.references.map((reference) => reference.reference)])].some((value) => value.toLowerCase().includes(term)))
      && (!operationStatus || expedition.status === operationStatus)
      && (!carrier || expedition.carrier === carrier)
      && (!dateFrom || date >= dateFrom)
      && (!dateTo || date <= dateTo);
  }), [carrier, dateFrom, dateTo, expeditions, operationStatus, search]);

  const exportExcel = () => {
    downloadTraceabilityExcel({ receptions: filteredReceptions, expeditions: filteredExpeditions, pallets: filtered });
    addAuditLog({ action: "Export Excel", entityType: "export", details: `${filteredReceptions.length} réception(s), ${filteredExpeditions.length} expédition(s), ${filtered.length} palette(s)` });
  };

  return (
    <div className="grid gap-6">
      <PageHeading
        eyebrow="Traçabilité complète"
        title="Historique"
        description="Retrouvez et exportez l’ensemble des mouvements de palettes selon les colonnes configurées."
        action={(
          <Button onClick={() => settings.exports.format === "excel" ? exportExcel() : downloadPalletsCsv(filtered, settings.exports.columns, settings.exports.format)}>
            <Download className="h-4 w-4" />
            {exportLabel}
          </Button>
        )}
      />

      <Card className="p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Palette, fournisseur, BL…" className="pl-10" />
          </div>
          <Select value={supplier} onChange={(event) => setSupplier(event.target.value)}>
            <option value="">Tous fournisseurs</option>
            {suppliers.map((item) => <option key={item}>{item}</option>)}
          </Select>
          <Select value={carrier} onChange={(event) => setCarrier(event.target.value)}>
            <option value="">Tous transporteurs</option>
            {carriers.map((item) => <option key={item}>{item}</option>)}
          </Select>
          <Select value={bay} onChange={(event) => setBay(event.target.value)}>
            <option value="">Toutes travées</option><option>JAPA</option><option>JAPL</option><option>JADI</option>
          </Select>
          <Select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">Tous les statuts</option>
            {Object.entries(statusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </Select>
          <Select value={operationStatus} onChange={(event) => setOperationStatus(event.target.value)}>
            <option value="">Statut opération</option>
            {Object.entries(operationStatusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </Select>
          <Input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} aria-label="Date de début" />
          <Input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} aria-label="Date de fin" />
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 p-5">
          <h2 className="font-bold text-ink">Réceptions / Expéditions</h2>
          <p className="mt-1 text-xs text-slate-400">Annulation sans suppression physique. Les éléments annulés ne sont plus comptés dans les statistiques principales.</p>
        </div>
        <div className="divide-y divide-slate-100">
          {[...filteredReceptions.map((item) => ({ kind: "reception" as const, item })), ...filteredExpeditions.map((item) => ({ kind: "expedition" as const, item }))].map(({ kind, item }) => (
            <div key={`${kind}-${item.id}`} className="grid gap-3 p-4 text-sm sm:grid-cols-[160px_1fr_160px_auto] sm:items-center sm:px-5">
              <span className="font-bold text-ink">{kind === "reception" ? "Réception" : "Expédition"}</span>
              <span>
                <span className="font-semibold">{item.number}</span>
                <span className="text-slate-500"> · BL {item.deliveryNote} · {item.carrier}</span>
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{operationStatusLabels[item.status]}</span>
              <div className="flex flex-wrap gap-2">
                {item.status !== "annulee" && (
                  <button
                    type="button"
                    onClick={() => {
                      sessionStorage.setItem(kind === "reception" ? "crossdock-edit-reception-id" : "crossdock-edit-expedition-id", item.id);
                      window.location.href = kind === "reception" ? "/receptions/nouvelle" : "/expeditions/nouvelle";
                    }}
                    className="inline-flex min-h-9 items-center justify-center rounded-xl bg-orange-50 px-3 text-xs font-bold text-orange-700 hover:bg-orange-100"
                  >
                    Modifier
                  </button>
                )}
                {item.status !== "annulee" && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!window.confirm(`Annuler ${item.number} ?`)) return;
                      if (kind === "reception") cancelReception(item.id);
                      else cancelExpedition(item.id);
                    }}
                    className="inline-flex min-h-9 items-center justify-center rounded-xl bg-red-50 px-3 text-xs font-bold text-red-700 hover:bg-red-100"
                  >
                    Annuler
                  </button>
                )}
              </div>
            </div>
          ))}
          {filteredReceptions.length + filteredExpeditions.length === 0 && <div className="p-8 text-center text-sm text-slate-500">Aucune opération trouvée.</div>}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-500"><FileClock className="h-5 w-5" /></span>
            <div>
              <h2 className="font-bold text-ink">Mouvements</h2>
              <p className="text-xs text-slate-400">{filtered.length} résultat{filtered.length > 1 ? "s" : ""}</p>
            </div>
          </div>
          <span className="hidden rounded-full bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-500 sm:inline-flex">
            {settings.exports.columns.filter((column) => column.enabled).length} colonnes exportées
          </span>
        </div>
        <div className="divide-y divide-slate-100">
          {filtered.map((pallet) => (
            <div key={pallet.id} className="flex items-center gap-3 p-4 sm:gap-4 sm:px-5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500"><Boxes className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2">
                  <p className="text-sm font-bold text-ink">{pallet.code}</p>
                  <span className="text-xs text-slate-300">•</span>
                  <p className="truncate text-sm font-medium text-slate-600">{pallet.supplier}</p>
                </div>
                <p className="mt-1 truncate text-xs text-slate-400">{formatFullDate(pallet.receivedAt)} · {pallet.articleReference} · {pallet.deliveryNote}</p>
              </div>
              <div className="hidden text-right sm:block">
                <p className="text-xs font-semibold text-slate-600">{pallet.bay}</p>
                <p className="mt-1 text-[10px] text-slate-400">{pallet.carrier}</p>
              </div>
              <StatusBadge status={pallet.status} />
            </div>
          ))}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 p-5">
          <h2 className="font-bold text-ink">Historique des actions</h2>
          <p className="mt-1 text-xs text-slate-400">Connexion, création, modification, validation, annulation, PDF et exports.</p>
        </div>
        <div className="divide-y divide-slate-100">
          {auditLogs.slice(0, 12).map((log) => (
            <div key={log.id} className="grid gap-2 p-4 text-sm sm:grid-cols-[180px_1fr_160px] sm:px-5">
              <span className="font-medium text-slate-500">{formatFullDate(log.createdAt)}</span>
              <span><span className="font-bold text-ink">{log.action}</span>{log.details && <span className="text-slate-500"> · {log.details}</span>}</span>
              <span className="font-semibold text-slate-600">{log.user}</span>
            </div>
          ))}
          {auditLogs.length === 0 && <div className="p-8 text-center text-sm text-slate-500">Aucune action historisée pour le moment.</div>}
        </div>
      </Card>
    </div>
  );
}
