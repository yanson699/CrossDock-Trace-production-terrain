"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, CheckCircle2, ChevronDown, ChevronRight, ClipboardCheck, CopyCheck, PackagePlus, Plus, Save, Trash2 } from "lucide-react";
import { Button, Card, Field, Input, PageHeading, Select, Textarea } from "@/components/ui";
import { calculateOperationTotals, calculateReferenceQuantity, calculateSupplierTotals, getReferenceContents, newPalletContentLine, newReferenceLine, newSupplierLine, operationStatusLabels, validateSupplierLines } from "@/lib/operation-model";
import type { Bay, PalletCondition, PalletContentLine, ReceptionRecord } from "@/lib/types";
import { useTraceability } from "@/providers/traceability-provider";

export default function NewReceptionPage() {
  const { receptions, expeditions, createReception, saveReception, validateReception, cancelReception, addAuditLog } = useTraceability();
  const [reception, setReception] = useState<ReceptionRecord | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [duplicateBlOpen, setDuplicateBlOpen] = useState(false);
  const [duplicateBlConfirmed, setDuplicateBlConfirmed] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [lastSave, setLastSave] = useState<string | null>(null);

  useEffect(() => {
    const editId = sessionStorage.getItem("crossdock-edit-reception-id");
    if (editId) {
      const existing = receptions.find((item) => item.id === editId);
      sessionStorage.removeItem("crossdock-edit-reception-id");
      if (existing) {
        setReception(existing);
        setEditMode(existing.status === "validee");
        return;
      }
    }
    const active = receptions.find((item) => item.status === "en_cours" || item.status === "brouillon");
    setReception(active ?? createReception());
  }, []);

  useEffect(() => {
    if (!reception || ["validee", "annulee"].includes(reception.status)) return;
    const timer = window.setInterval(() => {
      saveReception(reception);
      setLastSave(new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }));
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [reception, saveReception]);

  const totals = useMemo(() => calculateOperationTotals(reception?.suppliers ?? []), [reception]);
  const locked = !reception || reception.status === "annulee" || (reception.status === "validee" && !editMode);

  const patch = (next: Partial<ReceptionRecord>) => {
    if (!reception || locked) return;
    setReception({ ...reception, ...next, updatedAt: new Date().toISOString() });
  };

  const updateSupplier = (supplierId: string, value: string) => {
    patch({ suppliers: reception!.suppliers.map((supplier) => supplier.id === supplierId ? { ...supplier, supplier: value } : supplier) });
  };

  const addSupplier = () => {
    const supplier = newSupplierLine();
    patch({ suppliers: [...reception!.suppliers, supplier] });
    setCollapsed((current) => ({ ...current, [supplier.id]: false }));
  };

  const removeSupplier = (supplierId: string) => {
    if (reception!.suppliers.length === 1) return;
    patch({ suppliers: reception!.suppliers.filter((supplier) => supplier.id !== supplierId) });
  };

  const addReference = (supplierId: string) => {
    patch({ suppliers: reception!.suppliers.map((supplier) => supplier.id === supplierId ? { ...supplier, references: [...supplier.references, newReferenceLine()] } : supplier) });
  };

  const removeReference = (supplierId: string, referenceId: string) => {
    patch({
      suppliers: reception!.suppliers.map((supplier) => supplier.id === supplierId
        ? { ...supplier, references: supplier.references.length === 1 ? supplier.references : supplier.references.filter((reference) => reference.id !== referenceId) }
        : supplier),
    });
  };

  const updateReference = (supplierId: string, referenceId: string, field: string, value: string | number) => {
    patch({
      suppliers: reception!.suppliers.map((supplier) => supplier.id === supplierId ? {
        ...supplier,
        references: supplier.references.map((reference) => reference.id === referenceId ? { ...reference, [field]: value } : reference),
      } : supplier),
    });
  };

  const addReferenceContent = (supplierId: string, referenceId: string) => {
    patch({
      suppliers: reception!.suppliers.map((supplier) => supplier.id === supplierId ? {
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
      suppliers: reception!.suppliers.map((supplier) => supplier.id === supplierId ? {
        ...supplier,
        references: supplier.references.map((reference) => {
          if (reference.id !== referenceId) return reference;
          const contents = (reference.contents?.length ? reference.contents : getReferenceContents(reference));
          return { ...reference, contents: contents.length === 1 ? contents : contents.filter((content) => content.id !== contentId) };
        }),
      } : supplier),
    });
  };

  const updateReferenceContent = (supplierId: string, referenceId: string, contentId: string, field: keyof PalletContentLine, value: string) => {
    patch({
      suppliers: reception!.suppliers.map((supplier) => supplier.id === supplierId ? {
        ...supplier,
        references: supplier.references.map((reference) => {
          if (reference.id !== referenceId) return reference;
          const contents = (reference.contents?.length ? reference.contents : getReferenceContents(reference));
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
    if (!reception) return;
    saveReception(reception);
    setLastSave(new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }));
  };

  const requestValidation = (event: FormEvent) => {
    event.preventDefault();
    if (!reception) return;
    const nextErrors = [
      ...validateSupplierLines(reception.suppliers),
      ...(!reception.deliveryNote.trim() ? ["Le numéro BL est obligatoire."] : []),
      ...(!reception.carrier.trim() ? ["Le transporteur est obligatoire."] : []),
    ];
    setErrors(nextErrors);
    if (nextErrors.length) return;
    const normalizedBl = reception.deliveryNote.trim().toLowerCase();
    const duplicate = normalizedBl && [
      ...receptions.filter((item) => item.id !== reception.id && item.status !== "annulee").map((item) => item.deliveryNote),
      ...expeditions.filter((item) => item.status !== "annulee").map((item) => item.deliveryNote),
    ].some((deliveryNote) => deliveryNote.trim().toLowerCase() === normalizedBl);
    if (duplicate && !duplicateBlConfirmed) {
      setDuplicateBlOpen(true);
      return;
    }
    setConfirmOpen(true);
  };

  const confirmValidation = async () => {
    if (!reception) return;
    try {
      saveReception(reception);
      const validated = await validateReception(reception.id, reception);
      setReception(validated);
      setSuccess(validated.number);
      setConfirmOpen(false);
    } catch (error) {
      setErrors(String(error instanceof Error ? error.message : error).split("\n"));
      setConfirmOpen(false);
    }
  };

  if (!reception) return null;

  if (success) {
    return (
      <div className="mx-auto max-w-xl pt-6 sm:pt-14">
        <Card className="p-6 text-center sm:p-10">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-emerald-50 text-emerald-600"><CheckCircle2 className="h-9 w-9" /></span>
          <p className="mt-6 text-xs font-bold uppercase tracking-[.16em] text-emerald-600">Réception validée</p>
          <h1 className="mt-2 text-2xl font-bold text-ink">{success}</h1>
          <p className="mt-2 text-sm text-slate-500">Les palettes uniques ont été créées et le PDF de réception est disponible.</p>
          <div className="mt-7 grid gap-3 sm:grid-cols-3">
            <Button variant="secondary" onClick={() => { const draft = createReception(); setReception(draft); setSuccess(null); }}>Nouvelle réception</Button>
            <Link href="/telechargements" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white">Télécharger</Link>
            <Link href="/stock" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700">Voir le stock</Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <form onSubmit={requestValidation} className="grid gap-7">
      <PageHeading
        eyebrow="Réception en cours"
        title={`Réception ${reception.number}`}
        description="Saisissez les fournisseurs au fil du déchargement. La réception reste modifiable tant qu’elle n’est pas validée définitivement."
      />

      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <div className="grid gap-5">
          <Card className="p-5 sm:p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Numéro BL" required><Input value={reception.deliveryNote} onChange={(event) => { setDuplicateBlConfirmed(false); patch({ deliveryNote: event.target.value }); }} disabled={locked} placeholder="BL transporteur" /></Field>
              <Field label="Transporteur" required><Input value={reception.carrier} onChange={(event) => patch({ carrier: event.target.value })} disabled={locked} placeholder="Nom du transporteur" /></Field>
              <Field label="Travée" required><Select value={reception.bay} onChange={(event) => patch({ bay: event.target.value as Bay })} disabled={locked}><option>JAPA</option><option>JAPL</option><option>JADI</option></Select></Field>
              <Field label="Statut"><Input value={operationStatusLabels[reception.status]} disabled /></Field>
              <div className="sm:col-span-2"><Field label="Commentaires"><Textarea value={reception.comments ?? ""} onChange={(event) => patch({ comments: event.target.value })} disabled={locked} placeholder="Informations utiles, écarts, remarques…" /></Field></div>
            </div>
          </Card>

          {errors.length > 0 && (
            <Card className="border-red-100 bg-red-50 p-4">
              <div className="flex gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                <div>
                  <p className="text-sm font-bold text-red-700">Impossible de valider</p>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-red-700">{errors.map((error) => <li key={error}>{error}</li>)}</ul>
                </div>
              </div>
            </Card>
          )}

          <div className="grid gap-4">
            {reception.suppliers.map((supplier, supplierIndex) => {
              const supplierTotals = calculateSupplierTotals(supplier);
              const isCollapsed = collapsed[supplier.id] ?? false;
              return (
                <Card key={supplier.id} className="overflow-hidden">
                  <button type="button" onClick={() => setCollapsed((current) => ({ ...current, [supplier.id]: !isCollapsed }))} className="flex w-full items-center gap-3 border-b border-slate-100 p-4 text-left sm:p-5">
                    {isCollapsed ? <ChevronRight className="h-5 w-5 text-slate-400" /> : <ChevronDown className="h-5 w-5 text-slate-400" />}
                    <div className="min-w-0 flex-1">
                      <p className="font-black text-ink">{supplier.supplier || `Fournisseur ${supplierIndex + 1}`}</p>
                      <p className="mt-1 text-xs text-slate-500">{supplierTotals.palletCount} palettes · quantité {supplierTotals.quantity} · {supplier.references.length} référence(s)</p>
                    </div>
                    {!locked && <span onClick={(event) => { event.stopPropagation(); removeSupplier(supplier.id); }} className="grid h-9 w-9 place-items-center rounded-xl text-red-500 hover:bg-red-50"><Trash2 className="h-4 w-4" /></span>}
                  </button>

                  {!isCollapsed && (
                    <div className="grid gap-4 p-4 sm:p-5">
                      <Field label="Nom du fournisseur" required><Input value={supplier.supplier} onChange={(event) => updateSupplier(supplier.id, event.target.value)} disabled={locked} placeholder="Ex. Jesus Oñate, Teknia…" /></Field>
                      <div className="grid gap-3">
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
                                  <div key={content.id} className="grid gap-2 rounded-xl bg-white p-3 ring-1 ring-slate-200 lg:grid-cols-[1.2fr_.7fr_.7fr_auto]">
                                    <Input value={content.reference} onChange={(event) => updateReferenceContent(supplier.id, reference.id, content.id, "reference", event.target.value)} disabled={locked} placeholder="Référence article" />
                                    <Input type="number" min={1} value={content.quantity} onChange={(event) => updateReferenceContent(supplier.id, reference.id, content.id, "quantity", event.target.value)} disabled={locked} placeholder="Quantité" />
                                    <Select value={content.condition ?? "conforme"} onChange={(event) => updateReferenceContent(supplier.id, reference.id, content.id, "condition", event.target.value)} disabled={locked}><option value="conforme">Conforme</option><option value="abimee">Abîmée</option><option value="litige">Litige</option></Select>
                                    {!locked && <button type="button" onClick={() => removeReferenceContent(supplier.id, reference.id, content.id)} className="grid min-h-12 place-items-center rounded-xl text-red-500 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>}
                                  </div>
                                ))}
                              </div>
                              {!locked && <Button type="button" variant="secondary" onClick={() => addReferenceContent(supplier.id, reference.id)}><Plus className="h-4 w-4" />Ajouter une référence à la palette</Button>}
                            </div>
                          );
                        })}
                      </div>
                      {!locked && <Button type="button" variant="secondary" onClick={() => addReference(supplier.id)}><Plus className="h-4 w-4" />Ajouter une palette / groupe</Button>}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>

          {!locked && <Button type="button" variant="secondary" onClick={addSupplier}><Plus className="h-4 w-4" />Ajouter un fournisseur</Button>}
        </div>

        <aside className="grid content-start gap-4 xl:sticky xl:top-24">
          <Card className="p-5">
            <h3 className="text-sm font-bold text-ink">Totaux réception</h3>
            <dl className="mt-4 grid gap-3 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Fournisseurs</dt><dd className="font-bold text-ink">{totals.supplierCount}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Références</dt><dd className="font-bold text-ink">{totals.referenceCount}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Palettes</dt><dd className="font-bold text-ink">{totals.palletCount}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Quantité totale</dt><dd className="font-bold text-ink">{totals.quantity}</dd></div>
            </dl>
            {lastSave && <p className="mt-4 text-xs text-slate-400">Sauvegarde auto : {lastSave}</p>}
          </Card>

          <div className="grid gap-3">
            {!locked && <Button type="button" variant="secondary" onClick={saveNow}><Save className="h-4 w-4" />Sauvegarder</Button>}
            {!locked && <Button type="submit"><ClipboardCheck className="h-4 w-4" />Valider définitivement</Button>}
            {!locked && <Button type="button" variant="danger" onClick={() => { if (window.confirm("Annuler cette réception ? Elle restera visible dans l’historique.")) { cancelReception(reception.id); patch({ status: "annulee" }); } }}><Trash2 className="h-4 w-4" />Annuler la réception</Button>}
            <Link href="/stock" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"><ArrowLeft className="h-4 w-4" />Retour stock</Link>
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
              <Button type="button" onClick={() => { setDuplicateBlOpen(false); setDuplicateBlConfirmed(true); addAuditLog({ action: "Alerte BL en double confirmée", entityType: "reception", entityId: reception.id, details: reception.deliveryNote }); setConfirmOpen(true); }}>Continuer quand même</Button>
            </div>
          </Card>
        </div>
      )}

      {confirmOpen && (
        <div className="fixed inset-0 z-[70] grid place-items-end bg-slate-950/60 backdrop-blur-sm sm:place-items-center sm:p-5">
          <button type="button" className="absolute inset-0" onClick={() => setConfirmOpen(false)} aria-label="Fermer" />
          <Card className="relative z-10 w-full max-w-lg rounded-b-none p-5 sm:rounded-2xl sm:p-6">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-orange-50 text-orange-600"><CopyCheck className="h-5 w-5" /></span>
              <div><p className="text-xs font-bold uppercase tracking-wider text-orange-600">Confirmation finale</p><h2 className="text-xl font-black text-ink">Valider {reception.number} ?</h2></div>
            </div>
            <dl className="mt-5 grid gap-3 rounded-2xl bg-slate-50 p-4 text-sm">
              <div className="flex justify-between"><dt>Transporteur</dt><dd className="font-bold">{reception.carrier}</dd></div>
              <div className="flex justify-between"><dt>BL</dt><dd className="font-bold">{reception.deliveryNote}</dd></div>
              <div className="flex justify-between"><dt>Fournisseurs</dt><dd className="font-bold">{totals.supplierCount}</dd></div>
              <div className="flex justify-between"><dt>Palettes</dt><dd className="font-bold">{totals.palletCount}</dd></div>
              <div className="flex justify-between"><dt>Quantité totale</dt><dd className="font-bold">{totals.quantity}</dd></div>
            </dl>
            <p className="mt-4 text-sm leading-6 text-slate-600">Après validation, la réception sera verrouillée, les palettes seront créées et le PDF sera généré.</p>
            <div className="mt-6 grid grid-cols-2 gap-3"><Button type="button" variant="secondary" onClick={() => setConfirmOpen(false)}>Modifier</Button><Button type="button" onClick={confirmValidation}>Valider</Button></div>
          </Card>
        </div>
      )}
    </form>
  );
}
