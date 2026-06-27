"use client";

import { useMemo, useState } from "react";
import { Download, Eye, FileArchive, FileText, Search } from "lucide-react";
import { Button, Card, Input, PageHeading, Select } from "@/components/ui";
import { documentStatusLabels, documentTypeLabels, downloadGeneratedDocument, previewGeneratedDocument } from "@/lib/document-pdf";
import { formatDateTime } from "@/lib/format";
import type { GeneratedDocument, GeneratedDocumentType } from "@/lib/types";
import { useTraceability } from "@/providers/traceability-provider";

const typeOptions: Array<{ value: "all" | GeneratedDocumentType; label: string }> = [
  { value: "all", label: "Tous les types" },
  { value: "delivery_note", label: "Bons de livraison" },
  { value: "reception_report", label: "Documents de réception" },
];

function DocumentIcon({ type }: { type: GeneratedDocumentType }) {
  if (type === "delivery_note") return <FileText className="h-5 w-5" />;
  return <FileArchive className="h-5 w-5" />;
}

function DocumentPreview({ document, onClose, onDownload }: { document: GeneratedDocument; onClose: () => void; onDownload: (document: GeneratedDocument) => void }) {
  return (
    <div className="fixed inset-0 z-[70] grid place-items-end bg-slate-950/60 backdrop-blur-sm sm:place-items-center sm:p-5">
      <button className="absolute inset-0" onClick={onClose} aria-label="Fermer l’aperçu" />
      <Card className="relative z-10 w-full max-w-2xl rounded-b-none p-5 sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-orange-600">Aperçu document</p>
            <h2 className="mt-1 text-xl font-black text-ink">{document.title}</h2>
            <p className="mt-1 text-sm text-slate-500">{document.number} · {formatDateTime(document.createdAt)}</p>
          </div>
          <Button variant="secondary" onClick={onClose}>Fermer</Button>
        </div>

        <div className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs text-slate-400">Type</p><p className="mt-1 font-bold text-ink">{documentTypeLabels[document.type]}</p></div>
          <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs text-slate-400">Statut</p><p className="mt-1 font-bold text-ink">{documentStatusLabels[document.status]}</p></div>
          <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs text-slate-400">Référence</p><p className="mt-1 font-bold text-ink">{document.payload.reference}</p></div>
          <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs text-slate-400">Palettes</p><p className="mt-1 font-bold text-ink">{document.payload.palletCount}</p></div>
          <div className="rounded-2xl bg-slate-50 p-4 sm:col-span-2">
            <p className="text-xs text-slate-400">Identifiants palettes</p>
            <p className="mt-1 break-words font-medium text-ink">{document.payload.palletCodes.join(", ")}</p>
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Button variant="secondary" onClick={() => previewGeneratedDocument(document)}><Eye className="h-4 w-4" />Ouvrir le PDF</Button>
          <Button onClick={() => onDownload(document)}><Download className="h-4 w-4" />Télécharger PDF</Button>
        </div>
      </Card>
    </div>
  );
}

export default function DownloadsPage() {
  const { documents, addAuditLog } = useTraceability();
  const [query, setQuery] = useState("");
  const [type, setType] = useState<"all" | GeneratedDocumentType>("all");
  const [status, setStatus] = useState<"all" | GeneratedDocument["status"]>("all");
  const [preview, setPreview] = useState<GeneratedDocument | null>(null);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return documents.filter((document) => {
      const matchesType = type === "all" || document.type === type;
      const matchesStatus = status === "all" || document.status === status;
      const matchesQuery = !term || [
        document.number,
        document.title,
        document.payload.reference,
        document.payload.carrier,
        document.payload.siteRecipient,
        document.payload.origin,
        ...document.payload.palletCodes,
      ].filter(Boolean).some((value) => String(value).toLowerCase().includes(term));
      return matchesType && matchesStatus && matchesQuery;
    });
  }, [documents, query, status, type]);

  const downloadPdf = (document: GeneratedDocument) => {
    downloadGeneratedDocument(document);
    addAuditLog({ action: "Téléchargement PDF", entityType: "document", entityId: document.id, details: document.number });
  };

  return (
    <div className="grid gap-7">
      <PageHeading
        eyebrow="Documents générés"
        title="Téléchargements"
        description="Retrouvez les bons de livraison et documents de réception générés automatiquement lors des validations."
      />

      <Card className="p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-[1fr_220px_180px]">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher numéro, référence, palette, transporteur…" className="pl-10" />
          </div>
          <Select value={type} onChange={(event) => setType(event.target.value as "all" | GeneratedDocumentType)}>
            {typeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </Select>
          <Select value={status} onChange={(event) => setStatus(event.target.value as "all" | GeneratedDocument["status"])}>
            <option value="all">Tous statuts</option>
            <option value="genere">Généré</option>
            <option value="archive">Archivé</option>
          </Select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 p-5">
          <h2 className="font-bold text-ink">Documents disponibles</h2>
          <p className="mt-1 text-xs text-slate-400">{filtered.length} document{filtered.length > 1 ? "s" : ""} affiché{filtered.length > 1 ? "s" : ""}</p>
        </div>

        <div className="divide-y divide-slate-100">
          {filtered.map((document) => (
            <div key={document.id} className="grid gap-4 p-4 sm:px-5 lg:grid-cols-[44px_1.2fr_.9fr_.75fr_auto] lg:items-center">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-orange-50 text-orange-600">
                <DocumentIcon type={document.type} />
              </span>
              <div>
                <p className="font-bold text-ink">{document.number}</p>
                <p className="mt-1 text-xs text-slate-500">{documentTypeLabels[document.type]} · {document.title}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Créé le</p>
                <p className="mt-1 text-sm font-medium text-slate-700">{formatDateTime(document.createdAt)}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Référence</p>
                <p className="mt-1 text-sm font-medium text-slate-700">{document.payload.reference}</p>
              </div>
              <div className="flex flex-wrap gap-2 lg:justify-end">
                <button onClick={() => setPreview(document)} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"><Eye className="h-4 w-4" />Prévisualiser</button>
                <button onClick={() => downloadPdf(document)} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-3 text-xs font-semibold text-white transition hover:bg-orange-600"><Download className="h-4 w-4" />Télécharger</button>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="p-12 text-center">
              <FileArchive className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-slate-600">Aucun document disponible</p>
              <p className="mt-1 text-xs text-slate-400">Validez une réception ou une expédition pour générer automatiquement un PDF.</p>
            </div>
          )}
        </div>
      </Card>

      {preview && <DocumentPreview document={preview} onClose={() => setPreview(null)} onDownload={downloadPdf} />}
    </div>
  );
}
