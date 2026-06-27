"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Boxes, Filter, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { PalletAlertBadge } from "@/components/operations-widgets";
import { Card, Input, PageHeading, Select, StatusBadge } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import { filterPalletsQuickly, isActivePallet } from "@/lib/pallet-insights";
import { conditionLabels, statusLabels } from "@/lib/types";
import { useTraceability } from "@/providers/traceability-provider";

export default function StockPage() {
  const { pallets } = useTraceability();
  const [search, setSearch] = useState("");
  const [supplier, setSupplier] = useState("");
  const [bay, setBay] = useState("");
  const [status, setStatus] = useState("");
  const [date, setDate] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setSupplier(params.get("supplier") ?? "");
    setBay(params.get("bay") ?? "");
    setStatus(params.get("status") ?? "");
    setDate(params.get("date") ?? "");
  }, []);

  const suppliers = [...new Set(pallets.map((pallet) => pallet.supplier))].sort();
  const filtered = useMemo(() => {
    const active = pallets.filter(isActivePallet);
    return filterPalletsQuickly(active, search).filter((pallet) =>
      (!supplier || pallet.supplier === supplier)
      && (!bay || pallet.bay === bay)
      && (!status || pallet.status === status)
      && (!date || pallet.receivedAt.startsWith(date)),
    );
  }, [pallets, search, supplier, bay, status, date]);

  const activeFilters = [supplier, bay, status, date].filter(Boolean).length;
  const reset = () => {
    setSupplier("");
    setBay("");
    setStatus("");
    setDate("");
    setSearch("");
  };

  return (
    <div className="grid gap-6">
      <PageHeading
        eyebrow="Inventaire en transit"
        title="Palettes en stock"
        description={`${filtered.length} palette${filtered.length > 1 ? "s" : ""} visible${filtered.length > 1 ? "s" : ""}. Recherche par palette, BL, fournisseur ou référence article.`}
        action={(
          <Link href="/receptions/nouvelle" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white">
            <Plus className="h-4 w-4" />
            Réception
          </Link>
        )}
      />

      <Card className="p-4 sm:p-5">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Palette, BL, fournisseur, référence article…" className="min-h-14 pl-10 text-base" />
          </div>
          <button onClick={() => setFiltersOpen((value) => !value)} className="relative inline-flex min-h-14 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-600 lg:hidden">
            <SlidersHorizontal className="h-4 w-4" />
            Filtres
            {activeFilters > 0 && <span className="grid h-5 w-5 place-items-center rounded-full bg-orange-500 text-[10px] text-white">{activeFilters}</span>}
          </button>
        </div>
        <div className={`${filtersOpen ? "grid" : "hidden"} mt-3 gap-3 sm:grid-cols-2 lg:grid lg:grid-cols-5`}>
          <Select value={supplier} onChange={(event) => setSupplier(event.target.value)}>
            <option value="">Tous les fournisseurs</option>
            {suppliers.map((item) => <option key={item}>{item}</option>)}
          </Select>
          <Select value={bay} onChange={(event) => setBay(event.target.value)}>
            <option value="">Toutes les travées</option>
            <option>JAPA</option>
            <option>JAPL</option>
            <option>JADI</option>
          </Select>
          <Select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">Tous les statuts</option>
            {Object.entries(statusLabels).filter(([key]) => key !== "expediee").map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </Select>
          <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          <button onClick={reset} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl text-sm font-semibold text-slate-500 hover:bg-slate-50">
            <X className="h-4 w-4" />
            Réinitialiser
          </button>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[980px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[10px] font-bold uppercase tracking-[.1em] text-slate-400">
                <th className="px-5 py-3.5">Palette</th>
                <th className="px-4 py-3.5">Fournisseur / article</th>
                <th className="px-4 py-3.5">Réception</th>
                <th className="px-4 py-3.5">BL / Transporteur</th>
                <th className="px-4 py-3.5">Travée</th>
                <th className="px-4 py-3.5">Alerte</th>
                <th className="px-4 py-3.5">État</th>
                <th className="px-5 py-3.5">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((pallet) => (
                <tr key={pallet.id} className="transition hover:bg-slate-50/60">
                  <td className="px-5 py-4">
                    <Link href={`/palettes/${pallet.id}`} className="group flex items-center gap-3">
                      <span className="grid h-9 w-9 place-items-center rounded-lg bg-slate-100 text-slate-500"><Boxes className="h-4 w-4" /></span>
                      <span className="text-sm font-bold text-ink group-hover:text-orange-600">{pallet.code}</span>
                    </Link>
                  </td>
                  <td className="px-4 py-4">
                    <p className="text-sm font-semibold text-ink">{pallet.supplier}</p>
                    <p className="mt-0.5 text-xs text-slate-400">{pallet.articleReference} · {pallet.quantity} u.</p>
                  </td>
                  <td className="px-4 py-4 text-xs font-medium text-slate-600">{formatDateTime(pallet.receivedAt)}</td>
                  <td className="px-4 py-4">
                    <p className="text-xs font-semibold text-slate-600">{pallet.deliveryNote}</p>
                    <p className="mt-0.5 text-xs text-slate-400">{pallet.carrier}</p>
                  </td>
                  <td className="px-4 py-4"><span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-600">{pallet.bay}</span></td>
                  <td className="px-4 py-4"><PalletAlertBadge pallet={pallet} compact /></td>
                  <td className={`px-4 py-4 text-xs font-semibold ${pallet.condition === "conforme" ? "text-emerald-600" : "text-red-600"}`}>{conditionLabels[pallet.condition]}</td>
                  <td className="px-5 py-4"><StatusBadge status={pallet.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="divide-y divide-slate-100 md:hidden">
          {filtered.map((pallet) => (
            <Link key={pallet.id} href={`/palettes/${pallet.id}`} className="block p-4 active:bg-orange-50">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-slate-100 text-slate-500"><Boxes className="h-6 w-6" /></span>
                  <div className="min-w-0">
                    <p className="text-lg font-black text-ink">{pallet.code}</p>
                    <p className="truncate text-sm text-slate-500">{pallet.supplier}</p>
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 text-slate-300" />
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <StatusBadge status={pallet.status} />
                <PalletAlertBadge pallet={pallet} compact />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-xs">
                <div><p className="text-slate-400">Référence</p><p className="mt-1 font-semibold text-slate-700">{pallet.articleReference}</p></div>
                <div><p className="text-slate-400">Travée</p><p className="mt-1 font-semibold text-slate-700">{pallet.bay}</p></div>
                <div><p className="text-slate-400">Réception</p><p className="mt-1 font-semibold text-slate-700">{formatDateTime(pallet.receivedAt)}</p></div>
                <div><p className="text-slate-400">N° BL</p><p className="mt-1 font-semibold text-slate-700">{pallet.deliveryNote}</p></div>
              </div>
            </Link>
          ))}
        </div>

        {filtered.length === 0 && (
          <div className="grid place-items-center px-4 py-16 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400"><Filter className="h-6 w-6" /></span>
            <h3 className="mt-4 font-bold text-ink">Aucune palette trouvée</h3>
            <p className="mt-1 text-sm text-slate-500">Modifiez ou réinitialisez les filtres.</p>
          </div>
        )}
      </Card>
    </div>
  );
}
