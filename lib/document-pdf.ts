import type { GeneratedDocument } from "./types";

export const documentTypeLabels: Record<GeneratedDocument["type"], string> = {
  delivery_note: "Bon de livraison",
  reception_report: "Document de réception",
};

export const documentStatusLabels: Record<GeneratedDocument["status"], string> = {
  genere: "Généré",
  archive: "Archivé",
};

function toPdfText(value: string | number | undefined) {
  return String(value ?? "-")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’“”]/g, "'")
    .replace(/[^\x20-\x7E]/g, "-");
}

function escapePdfText(value: string | number | undefined) {
  return toPdfText(value).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function wrapText(value: string, maxLength = 88) {
  const words = toPdfText(value).split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxLength) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }

  if (current) lines.push(current);
  return lines.length ? lines : ["-"];
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function addText(commands: string[], x: number, y: number, text: string | number | undefined, size = 10, font = "F1") {
  commands.push(`BT /${font} ${size} Tf ${x} ${y} Td (${escapePdfText(text)}) Tj ET`);
}

function addWrapped(commands: string[], x: number, y: number, text: string | undefined, size = 9, lineHeight = 13) {
  wrapText(text ?? "-", 95).forEach((line, index) => addText(commands, x, y - index * lineHeight, line, size));
}

function addKeyValue(commands: string[], x: number, y: number, label: string, value: string | number | undefined) {
  addText(commands, x, y, label, 8);
  addText(commands, x, y - 15, value, 11, "F2");
}

function buildContent(document: GeneratedDocument) {
  const p = document.payload;
  const commands: string[] = [
    "0.95 0.95 0.95 rg 0 790 595 52 re f",
    "0.09 0.15 0.24 rg 0 790 595 52 re f",
    "1 0.52 0.15 rg 42 801 32 22 re f",
    "0 0 0 RG 0.8 w",
  ];

  addText(commands, 88, 817, "CrossDock Trace", 18, "F2");
  addText(commands, 88, 798, `${documentTypeLabels[document.type]} - ${document.number}`, 12);
  addText(commands, 420, 817, "Document genere", 9);
  addText(commands, 420, 802, formatDateTime(document.createdAt), 10, "F2");

  commands.push("0.85 0.88 0.92 RG 42 748 511 1 re f");
  addText(commands, 42, 760, "Informations principales", 13, "F2");

  if (document.type === "delivery_note") {
    addKeyValue(commands, 42, 725, "Site expediteur", p.siteSender);
    addKeyValue(commands, 300, 725, "Site destinataire", p.siteRecipient);
    addKeyValue(commands, 42, 675, "Transporteur", p.carrier);
    addKeyValue(commands, 300, 675, "Reference expedition", p.reference);
    addKeyValue(commands, 42, 625, "Nombre de palettes", p.palletCount);
    addKeyValue(commands, 300, 625, "Type palettes / emballages", p.packagingType);
    addKeyValue(commands, 42, 575, "Operateur", p.operatorCode);
  } else {
    addKeyValue(commands, 42, 725, "Origine", p.origin);
    addKeyValue(commands, 300, 725, "Site de reception", p.receptionSite);
    addKeyValue(commands, 42, 675, "Transporteur", p.carrier);
    addKeyValue(commands, 300, 675, "Reference reception", p.reference);
    addKeyValue(commands, 42, 625, "Nombre de palettes recues", p.palletCount);
    addKeyValue(commands, 300, 625, "Statut conformite", p.conformityStatus);
    addKeyValue(commands, 42, 575, "Operateur", p.operatorCode);
  }

  commands.push("0.85 0.88 0.92 RG 42 532 511 1 re f");
  addText(commands, 42, 545, "Detail fournisseurs / references", 13, "F2");
  let y = 515;
  addText(commands, 42, y, `Total palettes : ${p.palletCount}   Total quantite : ${p.totalQuantity ?? "-"}`, 10, "F2");
  y -= 20;
  for (const supplier of p.suppliers ?? []) {
    if (y < 340) break;
    addText(commands, 42, y, `${supplier.supplier} - ${supplier.palletTotal} palette(s) - quantite ${supplier.quantityTotal}`, 10, "F2");
    y -= 14;
    for (const reference of supplier.references) {
      if (y < 330) break;
      addText(commands, 58, y, `${reference.reference} | palettes ${reference.palletCount} | quantite ${reference.quantity} | ${reference.condition ?? "conforme"}`, 8);
      y -= 11;
      for (const content of reference.contents ?? []) {
        if ((reference.contents?.length ?? 0) <= 1 || y < 330) continue;
        addText(commands, 72, y, `- ${content.reference} : quantite ${content.quantity}`, 7);
        y -= 9;
      }
    }
    y -= 4;
  }
  if (!p.suppliers?.length) addWrapped(commands, 42, 515, p.palletCodes.join(", "), 9, 12);

  commands.push("0.85 0.88 0.92 RG 42 312 511 1 re f");
  addText(commands, 42, 325, document.type === "delivery_note" ? "Commentaires" : "Ecarts / litiges / commentaires", 13, "F2");
  addWrapped(commands, 42, 295, document.type === "delivery_note" ? p.comments : `${p.disputeSummary ?? "Aucun ecart declare"}${p.comments ? ` - ${p.comments}` : ""}`, 9, 12);

  commands.push("0.85 0.88 0.92 RG 42 236 511 1 re f");
  addText(commands, 42, 250, "Signatures", 13, "F2");

  const labels = document.type === "delivery_note"
    ? ["Expediteur", "Transporteur", "Receptionnaire"]
    : ["Operateur reception", "Transporteur", "Controle si necessaire"];

  labels.forEach((label, index) => {
    const x = 42 + index * 171;
    commands.push(`0.1 0.14 0.2 RG ${x} 115 150 88 re S`);
    addText(commands, x + 12, 185, label, 10, "F2");
    addText(commands, x + 12, 135, "Nom / code :", 8);
    addText(commands, x + 12, 122, "Signature :", 8);
  });

  addText(commands, 42, 72, "Document genere automatiquement par CrossDock Trace. Aucune donnee personnelle sensible n'est requise.", 8);
  addText(commands, 42, 58, `Identifiant document : ${document.id}`, 7);

  return commands.join("\n");
}

function createPdfBlob(content: string) {
  const contentObject = `5 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`;
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 6 0 R >> >> /Contents 5 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    contentObject,
    "6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const object of objects) {
    offsets.push(pdf.length);
    pdf += object;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  pdf += offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new Blob([pdf], { type: "application/pdf" });
}

export function createGeneratedDocumentPdf(document: GeneratedDocument) {
  return createPdfBlob(buildContent(document));
}

export function downloadGeneratedDocument(generatedDocument: GeneratedDocument) {
  const blob = createGeneratedDocumentPdf(generatedDocument);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${generatedDocument.number}.pdf`;
  link.click();
  URL.revokeObjectURL(url);
}

export function previewGeneratedDocument(generatedDocument: GeneratedDocument) {
  const blob = createGeneratedDocumentPdf(generatedDocument);
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank", "noopener,noreferrer");
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
