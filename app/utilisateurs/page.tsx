"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Archive, Edit3, MoreHorizontal, Plus, Shield, UserCheck, Users, X } from "lucide-react";
import { Button, Card, Field, Input, PageHeading, Select } from "@/components/ui";
import { roleLabels, type RoleKey } from "@/lib/settings";
import { sanitizeCode, sanitizeText } from "@/lib/sanitize";

type InternalUserStatus = "active" | "inactive" | "archived";

interface InternalUser {
  id: string;
  anonymousId: string;
  internalCode: string;
  initials: string;
  role: RoleKey;
  status: InternalUserStatus;
  updatedAt: string;
}

const STORAGE_KEY = "crossdock-internal-users-v2";

const defaultUsers: InternalUser[] = [];

const statusLabels: Record<InternalUserStatus, string> = {
  active: "Actif",
  inactive: "Inactif",
  archived: "Archivé",
};

const statusStyles: Record<InternalUserStatus, string> = {
  active: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  inactive: "bg-slate-100 text-slate-600 ring-slate-200",
  archived: "bg-red-50 text-red-700 ring-red-100",
};

const blankForm = {
  anonymousId: "",
  internalCode: "",
  initials: "",
  role: "prestataire" as RoleKey,
  status: "active" as InternalUserStatus,
};

export default function UsersPage() {
  const [users, setUsers] = useState<InternalUser[]>(defaultUsers);
  const [loaded, setLoaded] = useState(false);
  const [menuUserId, setMenuUserId] = useState<string | null>(null);
  const [editingUser, setEditingUser] = useState<InternalUser | null>(null);
  const [form, setForm] = useState(blankForm);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        setUsers(JSON.parse(stored));
      } catch {
        setUsers(defaultUsers);
      }
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE_KEY, JSON.stringify(users));
  }, [loaded, users]);

  const stats = useMemo(() => ({
    total: users.filter((user) => user.status !== "archived").length,
    active: users.filter((user) => user.status === "active").length,
    roles: new Set(users.map((user) => user.role)).size,
  }), [users]);

  const openCreate = () => {
    setEditingUser(null);
    setForm({
      ...blankForm,
      anonymousId: `USR-${String(users.length + 1).padStart(3, "0")}`,
      internalCode: `CD-INT-${String(users.length + 1).padStart(2, "0")}`,
    });
  };

  const openEdit = (user: InternalUser) => {
    setEditingUser(user);
    setForm({
      anonymousId: user.anonymousId,
      internalCode: user.internalCode,
      initials: user.initials,
      role: user.role,
      status: user.status,
    });
    setMenuUserId(null);
  };

  const saveUser = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = {
      anonymousId: sanitizeCode(form.anonymousId, 40),
      internalCode: sanitizeCode(form.internalCode, 40),
      initials: sanitizeCode(form.initials, 4).slice(0, 3),
      role: form.role,
      status: form.status,
    };

    if (editingUser) {
      setUsers((current) => current.map((user) => user.id === editingUser.id ? { ...user, ...cleaned, updatedAt: new Date().toISOString() } : user));
    } else {
      setUsers((current) => [
        ...current,
        { id: crypto.randomUUID(), ...cleaned, updatedAt: new Date().toISOString() },
      ]);
    }

    setEditingUser(null);
    setForm(blankForm);
  };

  const toggleStatus = (user: InternalUser) => {
    setUsers((current) => current.map((item) => item.id === user.id ? {
      ...item,
      status: item.status === "active" ? "inactive" : "active",
      updatedAt: new Date().toISOString(),
    } : item));
    setMenuUserId(null);
  };

  const archiveUser = (user: InternalUser) => {
    if (!window.confirm(`Archiver ${user.anonymousId} ?`)) return;
    setUsers((current) => current.map((item) => item.id === user.id ? { ...item, status: "archived", updatedAt: new Date().toISOString() } : item));
    setMenuUserId(null);
  };

  return (
    <div className="grid gap-6">
      <PageHeading
        eyebrow="Administration"
        title="Utilisateurs"
        description="Gestion anonymisée des accès : aucun nom complet ni e-mail n’est affiché dans cette interface."
        action={<Button onClick={openCreate}><Plus className="h-4 w-4" />Créer un accès interne</Button>}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="flex items-center gap-4 p-5"><span className="grid h-11 w-11 place-items-center rounded-xl bg-blue-50 text-blue-600"><Users className="h-5 w-5" /></span><div><p className="text-2xl font-bold">{stats.total}</p><p className="text-xs text-slate-500">Identifiants non archivés</p></div></Card>
        <Card className="flex items-center gap-4 p-5"><span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-600"><UserCheck className="h-5 w-5" /></span><div><p className="text-2xl font-bold">{stats.active}</p><p className="text-xs text-slate-500">Accès actifs</p></div></Card>
        <Card className="flex items-center gap-4 p-5"><span className="grid h-11 w-11 place-items-center rounded-xl bg-violet-50 text-violet-600"><Shield className="h-5 w-5" /></span><div><p className="text-2xl font-bold">{stats.roles}</p><p className="text-xs text-slate-500">Rôles utilisés</p></div></Card>
      </div>

      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 p-5">
          <h2 className="font-bold text-ink">Accès internes anonymisés</h2>
          <p className="mt-1 text-xs text-slate-400">Les données personnelles inutiles sont volontairement absentes.</p>
        </div>
        <div className="divide-y divide-slate-100">
          {users.length === 0 && (
            <div className="p-10 text-center">
              <Users className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-bold text-slate-600">Aucun utilisateur configuré.</p>
              <p className="mt-1 text-xs text-slate-400">Créez un accès interne anonymisé lorsque nécessaire.</p>
            </div>
          )}
          {users.map((user) => (
            <div key={user.id} className={`relative flex items-center gap-3 p-4 sm:px-5 ${user.status === "archived" ? "bg-slate-50/70 opacity-70" : ""}`}>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-navy text-xs font-bold text-white">{user.initials || "ID"}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">{sanitizeText(user.anonymousId, 60)}</p>
                <p className="truncate text-xs text-slate-400">Code interne : {sanitizeText(user.internalCode, 60)}</p>
              </div>
              <span className={`hidden rounded-full px-2.5 py-1 text-xs font-semibold sm:inline-flex ${user.role === "admin" ? "bg-violet-50 text-violet-700" : user.role === "jtekt" ? "bg-blue-50 text-blue-700" : "bg-orange-50 text-orange-700"}`}>{roleLabels[user.role]}</span>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusStyles[user.status]}`}>{statusLabels[user.status]}</span>
              <button onClick={() => setMenuUserId(menuUserId === user.id ? null : user.id)} className="grid h-9 w-9 place-items-center rounded-lg text-slate-400 hover:bg-slate-100" aria-label={`Actions ${user.anonymousId}`}>
                <MoreHorizontal className="h-5 w-5" />
              </button>
              {menuUserId === user.id && (
                <div className="absolute right-4 top-14 z-20 w-56 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1 shadow-xl">
                  <button onClick={() => openEdit(user)} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"><Edit3 className="h-4 w-4" />Modifier les données</button>
                  <button onClick={() => toggleStatus(user)} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"><UserCheck className="h-4 w-4" />{user.status === "active" ? "Désactiver" : "Activer"}</button>
                  <button onClick={() => archiveUser(user)} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-red-600 hover:bg-red-50"><Archive className="h-4 w-4" />Archiver</button>
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>

      {(editingUser || form.anonymousId) && (
        <div className="fixed inset-0 z-[60] grid place-items-end bg-slate-950/55 backdrop-blur-sm sm:place-items-center sm:p-5">
          <button className="absolute inset-0" onClick={() => { setEditingUser(null); setForm(blankForm); }} aria-label="Fermer" />
          <Card className="relative z-10 w-full max-w-md rounded-b-none p-5 sm:rounded-2xl sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-orange-600">Accès anonymisé</p>
                <h2 className="mt-1 text-xl font-bold">{editingUser ? "Modifier l’utilisateur" : "Créer un accès interne"}</h2>
              </div>
              <button onClick={() => { setEditingUser(null); setForm(blankForm); }} className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-500"><X className="h-5 w-5" /></button>
            </div>

            <form onSubmit={saveUser} className="mt-6 grid gap-4">
              <Field label="Identifiant anonymisé" required><Input value={form.anonymousId} onChange={(event) => setForm({ ...form, anonymousId: event.target.value })} placeholder="USR-JTEKT-001" required /></Field>
              <Field label="Code interne" required><Input value={form.internalCode} onChange={(event) => setForm({ ...form, internalCode: event.target.value })} placeholder="CD-OPS-01" required /></Field>
              <Field label="Initiales ou code court" required><Input value={form.initials} onChange={(event) => setForm({ ...form, initials: event.target.value })} placeholder="JL" maxLength={3} required /></Field>
              <Field label="Rôle" required><Select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value as RoleKey })}><option value="prestataire">Prestataire</option><option value="jtekt">JTEKT</option><option value="admin">Admin</option></Select></Field>
              <Field label="Statut" required><Select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as InternalUserStatus })}><option value="active">Actif</option><option value="inactive">Inactif</option><option value="archived">Archivé</option></Select></Field>
              <div className="mt-2 grid grid-cols-2 gap-3"><Button type="button" variant="secondary" onClick={() => { setEditingUser(null); setForm(blankForm); }}>Annuler</Button><Button type="submit">Enregistrer</Button></div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
