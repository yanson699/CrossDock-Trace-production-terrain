"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Check, CheckCircle2, ChevronDown, ChevronRight, ClipboardCheck, CopyCheck, PackageCheck, Plus, Save, Search, Send, Trash2, Truck } from "lucide-react";
import { Button, Card, Field, Input, PageHeading, Textarea } from "@/components/ui";
import { calculateOperationTotals, calculateReferenceQuantity, calculateSupplierTotals, getReferenceContents, newPalletContentLine, newReferenceLine, newSupplierLine, operationStatusLabels, supplierLineHasData, validateSupplierLines } from "@/lib/operation-model";
import { isActivePallet } from "@/lib/pallet-insights";
import type { ExpeditionRecord, PalletContentLine } from "@/lib/types";
import { useTraceability } from "@/providers/traceability-provider";

export default function NewShipmentPage() {
  const { pallets, receptions, expeditions, createExpedition, saveExpedition, validateExpedition, cancelExpedition, addAuditLog } = useTraceability();
  const [expedition, setExpedition] = useState<ExpeditionRecord | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [duplicateBlOpen, setDuplicateBlOpen] = useState(false);
  const [duplicateBlConfirmed, setDuplicateBlConfirmed] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [lastSave, setLastSave] = useState<string | null>(null);

  useEffect(() => {
    const editId = sessionStorage.getItem("crossdock-edit-expedition-id");
    if (editId) {
      const existing = expeditions.find((item) => item.id === editId);
      sessionStorage.removeItem("crossdock-edit-expedition-id");
      if (existing) {
        setExpedition(existing);
        setEditMode(existing.status === "validee");
        return;
      }
    }
    const active = expeditions.find((item) => item.status === "en_cours" || item.status === "brouillon");
    setExpedition(active ?? createExpedition());
  }, []);

  useEffect(() => {
    if (!expedition || ["validee", "annulee"].includes(expedition.status)) return;
    const timer = window.setInterval(() => {
      saveExpedition(expedition);
      setLastSave(new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }));
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [expedition, saveExpedition]);

  const totals = useMemo(() => calculateOperationTotals(expedition?.suppliers ?? []), [expedition]);
  const locked = !expedition || expedition.status === "annulee" || (expedition.status === "validee" && !editMode);
  const availablePallets = useMemo(() => pallets.filter((pallet) => isActivePallet(pallet) && [pallet.code, pallet.supplier, pallet.articleReference, pallet.deliveryNote, pallet.carrier].some((value) => value.toLowerCase().includes(search.toLowerCase()))), [pallets, search]);
  const selectedPallets = useMemo(() => pallets.filter((pallet) => expedition?.palletIds.includes(pallet.id)), [expedition?.palletIds, pallets]);

  const patch = (next: Partial<ExpeditionRecord>) => {
    if (!expedition || locked) return;
    setExpedition({ ...expedition, ...next, updatedAt: new Date().toISOString() });
  };

  const togglePallet = (palletId: string) => {
    if (!expedition || locked) return;
    patch({ palletIds: expedition.palletIds.includes(palletId) ? expedition.palletIds.filter((id) => id !== palletId) : [...expedition.palletIds, palletId] });
  };

  const updateSupplier = (supplierId: string, value: string) => {
    patch({ suppliers: expedition!.suppliers.map((supplier) => supplier.id === supplierId ? { ...supplier, supplier: value } : supplier) });
  };

  const addSupplier = () => {
    const supplier = newSupplierLine();
    patch({ suppliers: [...expedition!.suppliers, supplier] });
    setCollapsed((current) => ({ ...current, [supplier.id]: false }));
  };

  const removeSupplier = (supplierId: string) => {
    if (expedition!.suppliers.length === 1) return;
    patch({ suppliers: expedition!.suppliers.filter((supplier) => supplier.id !== supplierId) });
  };

  const addReference = (supplierId: string) => {
    patch({ suppliers: expedition!.suppliers.map((supplier) => supplier.id === supplierId ? { ...supplier, references: [...supplier.references, newReferenceLine()] } : supplier) });
  };

  const removeReference = (supplierId: string, referenceId: string) => {
    patch({
      suppliers: expedition!.suppliers.map((supplier) => supplier.id === supplierId
        ? { ...supplier, references: supplier.references.length === 1 ? supplier.references : supplier.references.filter((reference) => reference.id !== referenceId) }
        : supplier),
    });
  };

  const updateReference = (supplierId: string, referenceId: string, field: string, value: string | number) => {
    patch({
      suppliers: expedition!.suppliers.map((supplier) => supplier.id === supplierId ? {
        ...supplier,
        references: supplier.references.map((reference) => reference.id === referenceId ? { ...reference, [field]: value } : reference),
      } : supplier),
    });
  };

  const addReferenceContent = (supplierId: string, referenceId: string) => {
    patch({
      suppliers: expedition!.suppliers.map((supplier) => supplier.id === supplierId ? {
        ...supplier,
        references: supplier.references.map((reference) => reference.id === referenceId ? {
          ...reference,
          contents: [...(reference.contents?.length ? reference.contents : getReferenceContents(reference)), newPalletContentLine()],
        } : reference),
      } : supplier),
    });
  };

  const removeReferenceContent = (supplierId: string, referenceId: string, contentId: string) => {
    patch({
      suppliers: expedition!.suppliers.map((supplier) => supplier.id === supplierId ? {
        ...supplier,
        references: supplier.references.map((reference) => {
          if (reference.id !== referenceId) return reference;
          const contents = reference.contents?.length ? reference.contents : getReferenceContents(reference);
          return { ...reference, contents: contents.length === 1 ? contents : contents.filter((content) => content.id !== contentId) };
        }),
      } : supplier),
    });
  };

  const updateReferenceContent = (supplierId: string, referenceId: string, contentId: string, field: keyof PalletContentLine, value: string) => {
    patch({
      suppliers: expedition!.suppliers.map((supplier) => supplier.id === supplierId ? {
        ...supplier,
        references: supplier.references.map((reference) => {
          if (reference.id !== referenceId) return reference;
          const contents = reference.contents?.length ? reference.contents : getReferenceContents(reference);
          return {
            ...reference,
            contents: contents.map((content) => content.id === contentId ? {
              ...content,
              [field]: field === "quantity" ? (value === "" ? "" : Number(value)) : field === "reference" ? value.toUpperCase() : value,
            } : content),
          };
        }),
      } : supplier),
    });
  };

  const saveNow = () => {
    if (!expedition) return;
    saveExpedition(expedition);
    setLastSave(new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }));
  };

  const requestValidation = (event: FormEvent) => {
    event.preventDefault();
    if (!expedition) return;
    const manualSuppliers = expedition.suppliers.filter(supplierLineHasData);
    const nextErrors = [
      ...(manualSuppliers.length ? validateSupplierLines(manualSuppliers) : []),
      ...(!expedition.palletIds.length && !manualSuppliers.length ? ["Sélectionnez au moins une palette du stock ou ajoutez un manque palettes stock."] : []),
      ...(!expedition.destination.trim() ? ["La destination est obligatoire."] : []),
      ...(!expedition.deliveryNote.trim() ? ["Le BL expédition est obligatoire."] : []),
      ...(!expedition.carrier.trim() ? ["Le transporteur est obligatoire."] : []),
    ];
    setErrors(nextErrors);
    if (nextErrors.length) return;
    const normalizedBl = expedition.deliveryNote.trim().toLowerCase();
    const duplicate = normalizedBl && [
      ...receptions.filter((item) => item.status !== "annulee").map((item) => item.deliveryNote),
      ...expeditions.filter((item) => item.id !== expedition.id && item.status !== "annulee").map((item) => item.deliveryNote),
    ].some((deliveryNote) => deliveryNote.trim().toLowerCase() === normalizedBl);
    if (duplicate && !duplicateBlConfirmed) {
      setDuplicateBlOpen(true);
      return;
    }
    setConfirmOpen(true);
  };

  const confirmValidation = async () => {
    if (!expedition) return;
    try {
      saveExpedition(expedition);
      const validated = await validateExpedition(expedition.id, expedition);
      setExpedition(validated);
      setSuccess(validated.number);
      setConfirmOpen(false);
    } catch (error) {
      setErrors(String(error instanceof Error ? error.message : error).split("\n"));
      setConfirmOpen(false);
    }
  };

  if (!expedition) return null;

  if (success) {
    return (
      <div className="mx-auto max-w-xl pt-6 sm:pt-14">
        <Card className="p-7 text-center sm:p-10">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-emerald-50 text-emerald-600"><CheckCircle2 className="h-9 w-9" /></span>
          <p className="mt-6 text-xs font-bold uppercase tracking-[.16em] text-emerald-600">Expédition validée</p>
          <h1 className="mt-2 text-2xl font-bold text-ink">{success}</h1>
          <p className="mt-2 text-sm text-slate-500">Le BL PDF a été généré et les palettes sélectionnées sont marquées comme expédiées.</p>
          <div className="mt-7 grid gap-3 sm:grid-cols-3"><Button variant="secondary" onClick={() => { const draft = createExpedition(); setExpedition(draft); setSuccess(null); }}>Nouvelle expédition</Button><Link href="/telechargements" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white">Télécharger le BL</Link><Link href="/historique" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700">Historique</Link></div>
        </Card>
      </div>
    );
  }

  return (
    <form onSubmit={requestValidation} className="grid gap-7">
      <PageHeading eyebrow="Sortie de flux" title={`Expédition ${expedition.number}`} description="Construisez l’expédition avec la même logique que les réceptions : fournisseurs, références, palettes, quantités et validation finale." />

      <div className="grid gap-5 xl:grid-cols-[1fr_370px]">
        <div className="grid gap-5">
          <Card className="p-5 sm:p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Site expéditeur"><Input value="Rhenus" disabled /></Field>
              <Field label="Destination" required><Input value={expedition.destination} onChange={(event) => patch({ destination: event.target.value })} disabled={locked} placeholder="Ex. JTEKT Irigny" /></Field>
              <Field label="Transporteur" required><Input value={expedition.carrier} onChange={(event) => patch({ carrier: event.target.value })} disabled={locked} placeholder="Transporteur" /></Field>
              <Field label="BL expédition" required><Input value={expedition.deliveryNote} onChange={(event) => { setDuplicateBlConfirmed(false); patch({ deliveryNote: event.target.value }); }} disabled={locked} placeholder="BL de sortie" /></Field>
              <Field label="Numéro tournée"><Input value={expedition.tourNumber} onChange={(event) => patch({ tourNumber: event.target.value })} disabled={locked} placeholder="Tournée" /></Field>
              <div className="sm:col-span-2"><Field label="Commentaires"><Textarea value={expedition.comments ?? ""} onChange={(event) => patch({ comments: event.target.value })} disabled={locked} placeholder="Instructions de départ…" /></Field></div>
            </div>
          </Card>

          {errors.length > 0 && (
            <Card className="border-red-100 bg-red-50 p-4">
              <div className="flex gap-3"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" /><div><p className="text-sm font-bold text-red-700">Impossible de valider</p><ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-red-700">{errors.map((error) => <li key={error}>{error}</li>)}</ul></div></div>
            </Card>
          )}

          <Card className="overflow-hidden">
            <div className="border-b border-slate-100 p-5">
              <div className="flex items-center gap-2"><PackageCheck className="h-5 w-5 text-orange-500" /><h2 className="font-bold text-ink">Palettes associées</h2></div>
              <div className="relative mt-4"><Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Recherche palette, fournisseur, référence, BL…" className="pl-10" /></div>
            </div>
            <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
              {availablePallets.map((pallet) => {
                const checked = expedition.palletIds.includes(pallet.id);
                return (
                  <button type="button" key={pallet.id} onClick={() => togglePallet(pallet.id)} disabled={locked} className={`flex w-full items-center gap-3 p-4 text-left ${checked ? "bg-orange-50" : "hover:bg-slate-50"}`}>
                    <span className={`grid h-6 w-6 place-items-center rounded-lg border-2 ${checked ? "border-orange-500 bg-orange-500 text-white" : "border-slate-300 text-transparent"}`}><Check className="h-4 w-4" /></span>
                    <span className="min-w-0 flex-1"><span className="block font-bold text-ink">{pallet.code}</span><span className="block truncate text-xs text-slate-500">{pallet.supplier} · {pallet.articleReference} · {pallet.deliveryNote}</span></span>
                  </button>
                );
              })}
              {availablePallets.length === 0 && <div className="p-8 text-center text-sm text-slate-500">Aucune palette disponible.</div>}
            </div>
          </Card>

          <Card className="border-red-100 bg-red-50/40 p-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 text-red-600" />
              <div>
                <h2 className="font-bold text-red-700">Manque palettes stock</h2>
                <p className="mt-1 text-sm text-red-600">À utiliser uniquement si une palette à expédier n'existe pas dans la liste de stock. L'action sera tracée avec le statut “Ajout manuel hors stock”.</p>
              </div>
            </div>
          </Card>

          {expedition.suppliers.map((supplier, supplierIndex) => {
            const supplierTotals = calculateSupplierTotals(supplier);
            const isCollapsed = collapsed[supplier.id] ?? false;
            return (
              <Card key={supplier.id} className="overflow-hidden">
                <button type="button" onClick={() => setCollapsed((current) => ({ ...current, [supplier.id]: !isCollapsed }))} className="flex w-full items-center gap-3 border-b border-slate-100 p-4 text-left sm:p-5">
                  {isCollapsed ? <ChevronRight className="h-5 w-5 text-slate-400" /> : <ChevronDown className="h-5 w-5 text-slate-400" />}
                  <div className="min-w-0 flex-1"><p className="font-black text-ink">{supplier.supplier || `Fournisseur ${supplierIndex + 1}`}</p><p className="mt-1 text-xs text-slate-500">{supplierTotals.palletCount} palettes · quantité {supplierTotals.quantity}</p></div>
                  {!locked && <span onClick={(event) => { event.stopPropagation(); removeSupplier(supplier.id); }} className="grid h-9 w-9 place-items-center rounded-xl text-red-500 hover:bg-red-50"><Trash2 className="h-4 w-4" /></span>}
                </button>
                {!isCollapsed && (
                  <div className="grid gap-4 p-4 sm:p-5">
                    <Field label="Nom du fournisseur" required><Input value={supplier.supplier} onChange={(event) => updateSupplier(supplier.id, event.target.value)} disabled={locked} placeholder="Fournisseur" /></Field>
                    {supplier.references.map((reference, referenceIndex) => {
                      const contents = reference.contents?.length ? reference.contents : getReferenceContents(reference);
                      const totalQuantity = calculateReferenceQuantity(reference);
                      return (
                        <div key={reference.id} className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-3">
                          <div className="grid gap-3 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
                            <Field label={`Palette / groupe ${referenceIndex + 1}`}>
                              <Input type="number" min={1} value={reference.palletCount} onChange={(event) => updateReference(supplier.id, reference.id, "palletCount", event.target.value === "" ? "" : Number(event.target.value))} disabled={locked} placeholder="Nombre de palettes" />
                            </Field>
                            <Field label="Nombre de pièces total">
                              <Input value={totalQuantity || ""} disabled placeholder="Calcul automatique" />
                            </Field>
                            {!locked && <button type="button" onClick={() => removeReference(supplier.id, reference.id)} className="grid min-h-12 place-items-center rounded-xl text-red-500 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>}
                          </div>
                          <div className="grid gap-2">
                            {contents.map((content) => (
                              <div key={content.id} className="grid gap-2 rounded-xl bg-white p-3 ring-1 ring-slate-200 lg:grid-cols-[1.2fr_.7fr_auto]">
                                <Input value={content.reference} onChange={(event) => updateReferenceContent(supplier.id, reference.id, content.id, "reference", event.target.value)} disabled={locked} placeholder="Référence article" />
                                <Input type="number" min={1} value={content.quantity} onChange={(event) => updateReferenceContent(supplier.id, reference.id, content.id, "quantity", event.target.value)} disabled={locked} placeholder="Quantité" />
                                {!locked && <button type="button" onClick={() => removeReferenceContent(supplier.id, reference.id, content.id)} className="grid min-h-12 place-items-center rounded-xl text-red-500 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>}
                              </div>
                            ))}
                          </div>
                          {!locked && <Button type="button" variant="secondary" onClick={() => addReferenceContent(supplier.id, reference.id)}><Plus className="h-4 w-4" />Ajouter une référence à la palette</Button>}
                        </div>
                      );
                    })}
                    {!locked && <Button type="button" variant="secondary" onClick={() => addReference(supplier.id)}><Plus className="h-4 w-4" />Ajouter une palette / groupe</Button>}
                  </div>
                )}
              </Card>
            );
          })}
          {!locked && <Button type="button" variant="danger" onClick={addSupplier}><Plus className="h-4 w-4" />Ajouter un fournisseur hors stock</Button>}
        </div>

        <aside className="grid content-start gap-4 xl:sticky xl:top-24">
          <Card className="p-5">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-orange-50 text-orange-600"><Truck className="h-5 w-5" /></span>
            <h3 className="mt-4 text-sm font-bold text-ink">Récapitulatif expédition</h3>
            <dl className="mt-4 grid gap-3 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Statut</dt><dd className="font-bold text-ink">{operationStatusLabels[expedition.status]}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Fournisseurs</dt><dd className="font-bold text-ink">{totals.supplierCount}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Palettes détail</dt><dd className="font-bold text-ink">{totals.palletCount}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Quantité</dt><dd className="font-bold text-ink">{totals.quantity}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Palettes sélectionnées</dt><dd className="font-bold text-ink">{selectedPallets.length}</dd></div>
            </dl>
            {lastSave && <p className="mt-4 text-xs text-slate-400">Sauvegarde auto : {lastSave}</p>}
          </Card>
          <div className="grid gap-3">
            {!locked && <Button type="button" variant="secondary" onClick={saveNow}><Save className="h-4 w-4" />Sauvegarder</Button>}
            {!locked && <Button type="submit"><Send className="h-4 w-4" />Valider définitivement</Button>}
            {!locked && <Button type="button" variant="danger" onClick={() => { if (window.confirm("Annuler cette expédition ?")) { cancelExpedition(expedition.id); patch({ status: "annulee" }); } }}><Trash2 className="h-4 w-4" />Annuler</Button>}
          </div>
        </aside>
      </div>

      {duplicateBlOpen && (
        <div className="fixed inset-0 z-[70] grid place-items-end bg-slate-950/60 backdrop-blur-sm sm:place-items-center sm:p-5">
          <button type="button" className="absolute inset-0" onClick={() => setDuplicateBlOpen(false)} aria-label="Fermer" />
          <Card className="relative z-10 w-full max-w-lg rounded-b-none p-5 sm:rounded-2xl sm:p-6">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-orange-50 text-orange-600"><AlertTriangle className="h-5 w-5" /></span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-orange-600">BL déjà utilisé</p>
                <h2 className="text-xl font-black text-ink">Attention : ce numéro de BL existe déjà.</h2>
              </div>
            </div>
            <p className="mt-4 text-sm leading-6 text-slate-600">Vous pouvez continuer, mais cette confirmation sera enregistrée dans l'historique.</p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <Button type="button" variant="secondary" onClick={() => { setDuplicateBlOpen(false); setDuplicateBlConfirmed(false); }}>Modifier le BL</Button>
              <Button type="button" onClick={() => { setDuplicateBlOpen(false); setDuplicateBlConfirmed(true); addAuditLog({ action: "Alerte BL en double confirmée", entityType: "expedition", entityId: expedition.id, details: expedition.deliveryNote }); setConfirmOpen(true); }}>Continuer quand même</Button>
            </div>
          </Card>
        </div>
      )}

      {confirmOpen && (
        <div className="fixed inset-0 z-[70] grid place-items-end bg-slate-950/60 backdrop-blur-sm sm:place-items-center sm:p-5">
          <button type="button" className="absolute inset-0" onClick={() => setConfirmOpen(false)} aria-label="Fermer" />
          <Card className="relative z-10 w-full max-w-lg rounded-b-none p-5 sm:rounded-2xl sm:p-6">
            <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-orange-50 text-orange-600"><CopyCheck className="h-5 w-5" /></span><div><p className="text-xs font-bold uppercase tracking-wider text-orange-600">Confirmation finale</p><h2 className="text-xl font-black text-ink">Valider {expedition.number} ?</h2></div></div>
            <dl className="mt-5 grid gap-3 rounded-2xl bg-slate-50 p-4 text-sm">
              <div className="flex justify-between"><dt>Transporteur</dt><dd className="font-bold">{expedition.carrier}</dd></div>
              <div className="flex justify-between"><dt>BL</dt><dd className="font-bold">{expedition.deliveryNote}</dd></div>
              <div className="flex justify-between"><dt>Destination</dt><dd className="font-bold">{expedition.destination}</dd></div>
              <div className="flex justify-between"><dt>Palettes détail</dt><dd className="font-bold">{totals.palletCount}</dd></div>
              <div className="flex justify-between"><dt>Quantité totale</dt><dd className="font-bold">{totals.quantity}</dd></div>
            </dl>
            <p className="mt-4 text-sm leading-6 text-slate-600">Après validation, l’expédition sera verrouillée et le BL PDF sera généré.</p>
            <div className="mt-6 grid grid-cols-2 gap-3"><Button type="button" variant="secondary" onClick={() => setConfirmOpen(false)}>Modifier</Button><Button type="button" onClick={confirmValidation}><ClipboardCheck className="h-4 w-4" />Valider</Button></div>
          </Card>
        </div>
      )}
    </form>
  );
}
