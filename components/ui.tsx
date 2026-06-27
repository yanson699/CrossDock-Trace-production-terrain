import { LoaderCircle } from "lucide-react";
import type { ButtonHTMLAttributes, InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import type { PalletStatus } from "@/lib/types";
import { statusLabels } from "@/lib/types";

export function Button({ className = "", variant = "primary", loading, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger"; loading?: boolean }) {
  const styles = {
    primary: "bg-orange-500 text-white hover:bg-orange-600 shadow-sm",
    secondary: "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
    ghost: "text-slate-600 hover:bg-slate-100",
    danger: "bg-red-600 text-white hover:bg-red-700",
  };
  return <button {...props} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${className}`} disabled={loading || props.disabled}>{loading && <LoaderCircle className="h-4 w-4 animate-spin" />}{children}</button>;
}

export function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: React.ReactNode }) {
  return <label className="grid gap-2 text-sm font-medium text-slate-700"><span>{label}{required && <span className="ml-1 text-orange-600">*</span>}</span>{children}{hint && <span className="text-xs font-normal text-slate-400">{hint}</span>}</label>;
}

const controlClass = "min-h-12 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-ink outline-none transition placeholder:text-slate-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-100";

export function Input({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) { return <input className={`${controlClass} ${className}`} {...props} />; }
export function Select({ className = "", ...props }: SelectHTMLAttributes<HTMLSelectElement>) { return <select className={`${controlClass} ${className}`} {...props} />; }
export function Textarea({ className = "", ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) { return <textarea className={`${controlClass} min-h-28 resize-y py-3 ${className}`} {...props} />; }

export function StatusBadge({ status }: { status: PalletStatus }) {
  const styles: Record<PalletStatus, string> = {
    recue: "bg-blue-50 text-blue-700 ring-blue-100",
    en_attente: "bg-amber-50 text-amber-700 ring-amber-100",
    prete: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    expediee: "bg-slate-100 text-slate-600 ring-slate-200",
    ajout_manuel_hors_stock: "bg-red-50 text-red-700 ring-red-100",
    litige: "bg-red-50 text-red-700 ring-red-100",
    retard: "bg-orange-50 text-orange-700 ring-orange-100",
    annulee: "bg-zinc-100 text-zinc-600 ring-zinc-200",
  };
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${styles[status]}`}><span className="mr-1.5 mt-[5px] h-1.5 w-1.5 rounded-full bg-current" />{statusLabels[status]}</span>;
}

export function PageHeading({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description: string; action?: React.ReactNode }) {
  return <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div>{eyebrow && <p className="mb-1 text-xs font-bold uppercase tracking-[.16em] text-orange-600">{eyebrow}</p>}<h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{title}</h1><p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-500">{description}</p></div>{action}</div>;
}

export function Card({ className = "", children }: { className?: string; children: React.ReactNode }) { return <section className={`rounded-2xl border border-slate-200/80 bg-white shadow-card ${className}`}>{children}</section>; }
