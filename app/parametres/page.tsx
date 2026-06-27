"use client";

import { useEffect, useMemo, useState, type ChangeEvent, type Dispatch, type SetStateAction } from "react";
import { Building2, Download, KeyRound, RotateCcw, Save, ShieldCheck, SlidersHorizontal, Truck, Users } from "lucide-react";
import { Button, Card, Field, Input, PageHeading, Select, Textarea } from "@/components/ui";
import { defaultSettings, roleLabels, type AppSettings, type ExportColumnSetting, type RoleSetting, type StatusSetting, type TestUserSetting } from "@/lib/settings";
import type { Bay } from "@/lib/types";
import { useSettings } from "@/providers/settings-provider";
import { useTraceability } from "@/providers/traceability-provider";

type SectionId = "site" | "crossdock" | "operations" | "users" | "exports";

const sections: Array<{ id: SectionId; label: string; icon: typeof Building2; description: string }> = [
  { id: "site", label: "Site", icon: Building2, description: "Identité de l’application et mode test" },
  { id: "crossdock", label: "Cross-dock", icon: SlidersHorizontal, description: "Travées, capacités et seuils d’alerte" },
  { id: "operations", label: "Opérations", icon: Truck, description: "Référentiels terrain et statuts palettes" },
  { id: "users", label: "Utilisateurs", icon: KeyRound, description: "Utilisateurs configurés, rôles et droits d’accès" },
  { id: "exports", label: "Exports", icon: Download, description: "Format et colonnes exportées" },
];

export default function SettingsPage() {
  const { settings, loaded, saveSettings, resetSettings } = useSettings();
  const { resetTestData } = useTraceability();
  const [active, setActive] = useState<SectionId>("site");
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [message, setMessage] = useState("");

  useEffect(() => setDraft(settings), [settings]);

  const activeSection = useMemo(() => sections.find((section) => section.id === active) ?? sections[0], [active]);

  const flash = (text: string) => {
    setMessage(text);
    window.setTimeout(() => setMessage(""), 2800);
  };

  const save = () => {
    saveSettings(draft);
    flash("Paramètres enregistrés en mode test.");
  };

  const resetSettingsOnly = () => {
    resetSettings();
    setDraft({ ...defaultSettings, updatedAt: new Date().toISOString() });
    flash("Paramètres réinitialisés.");
  };

  const resetAllTestData = () => {
    if (!window.confirm("Vider les données locales ? Cette action ne supprime rien dans Supabase.")) return;
    resetTestData();
    const nextSettings: AppSettings = {
      ...settings,
      users: {
        ...settings.users,
        activeTestUserId: "",
        testProfiles: [],
      },
      operations: {
        ...settings.operations,
        suppliers: [],
        carriers: [],
        destinations: [],
      },
      updatedAt: new Date().toISOString(),
    };
    setDraft(nextSettings);
    saveSettings(nextSettings);
    flash("Données locales vidées. L'application est prête pour une saisie réelle.");
  };

  const updateSite = <K extends keyof AppSettings["site"]>(key: K, value: AppSettings["site"][K]) => {
    setDraft((current) => ({ ...current, site: { ...current.site, [key]: value } }));
  };

  const updateCrossDock = <K extends keyof AppSettings["crossDock"]>(key: K, value: AppSettings["crossDock"][K]) => {
    setDraft((current) => ({ ...current, crossDock: { ...current.crossDock, [key]: value } }));
  };

  const updateBay = (id: Bay, patch: Partial<AppSettings["crossDock"]["bays"][number]>) => {
    setDraft((current) => ({
      ...current,
      crossDock: {
        ...current.crossDock,
        bays: current.crossDock.bays.map((bay) => bay.id === id ? { ...bay, ...patch } : bay),
      },
    }));
  };

  const updateOperations = <K extends keyof AppSettings["operations"]>(key: K, value: AppSettings["operations"][K]) => {
    setDraft((current) => ({ ...current, operations: { ...current.operations, [key]: value } }));
  };

  const updateStatus = (statusId: StatusSetting["id"], patch: Partial<StatusSetting>) => {
    setDraft((current) => ({
      ...current,
      operations: {
        ...current.operations,
        statuses: current.operations.statuses.map((status) => status.id === statusId ? { ...status, ...patch } : status),
      },
    }));
  };

  const updateRole = (roleId: RoleSetting["id"], patch: Partial<RoleSetting>) => {
    setDraft((current) => ({
      ...current,
      users: {
        ...current.users,
        roles: current.users.roles.map((role) => role.id === roleId ? { ...role, ...patch } : role),
      },
    }));
  };

  const updateTestProfile = (profileId: TestUserSetting["id"], patch: Partial<TestUserSetting>) => {
    setDraft((current) => ({
      ...current,
      users: {
        ...current.users,
        testProfiles: current.users.testProfiles.map((profile) => profile.id === profileId ? { ...profile, ...patch } : profile),
      },
    }));
  };

  const updateExportColumn = (columnId: ExportColumnSetting["id"], patch: Partial<ExportColumnSetting>) => {
    setDraft((current) => ({
      ...current,
      exports: {
        ...current.exports,
        columns: current.exports.columns.map((column) => column.id === columnId ? { ...column, ...patch } : column),
      },
    }));
  };

  if (!loaded) {
    return (
      <div className="grid gap-6">
        <PageHeading eyebrow="Administration" title="Paramètres" description="Chargement des préférences locales…" />
        <Card className="p-8 text-sm font-semibold text-slate-500">Lecture des paramètres…</Card>
      </div>
    );
  }

  return (
    <div className="grid gap-6">
      <PageHeading
        eyebrow="Administration"
        title="Paramètres"
        description="Configurez l’identité du site, les règles cross-dock, les référentiels opérationnels, les profils de test, les droits et les exports."
        action={(
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={resetSettingsOnly}><RotateCcw className="h-4 w-4" />Réinitialiser paramètres</Button>
            <Button variant="danger" onClick={resetAllTestData}><Users className="h-4 w-4" />Vider les données locales</Button>
            <Button onClick={save}><Save className="h-4 w-4" />Enregistrer</Button>
          </div>
        )}
      />

      {message && (
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          {message}
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[310px_1fr]">
        <Card className="p-3">
          <div className="grid gap-2">
            {sections.map((section) => {
              const Icon = section.icon;
              const selected = active === section.id;

              return (
                <button key={section.id} onClick={() => setActive(section.id)} className={`flex items-start gap-3 rounded-2xl p-3 text-left transition ${selected ? "bg-orange-50 text-orange-700 ring-1 ring-orange-100" : "hover:bg-slate-50"}`}>
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${selected ? "bg-white text-orange-600" : "bg-slate-100 text-slate-500"}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block text-sm font-black">{section.label}</span>
                    <span className="mt-0.5 block text-xs leading-5 text-slate-500">{section.description}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.16em] text-orange-600">Catégorie</p>
              <h2 className="mt-1 text-xl font-black text-ink">{activeSection.label}</h2>
              <p className="mt-1 text-sm text-slate-500">{activeSection.description}</p>
            </div>
            <span className="hidden rounded-full bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-500 sm:inline-flex">
              LocalStorage · prêt Supabase
            </span>
          </div>

          <div className="p-4 sm:p-5">
            {active === "site" && <SiteSettings settings={draft} updateSite={updateSite} />}
            {active === "crossdock" && <CrossDockSettings settings={draft} updateCrossDock={updateCrossDock} updateBay={updateBay} />}
            {active === "operations" && <OperationsSettings settings={draft} updateOperations={updateOperations} updateStatus={updateStatus} />}
            {active === "users" && <UsersSettings settings={draft} updateRole={updateRole} updateTestProfile={updateTestProfile} />}
            {active === "exports" && <ExportSettings settings={draft} setDraft={setDraft} updateExportColumn={updateExportColumn} />}
          </div>
        </Card>
      </div>
    </div>
  );
}

function SiteSettings({ settings, updateSite }: { settings: AppSettings; updateSite: <K extends keyof AppSettings["site"]>(key: K, value: AppSettings["site"][K]) => void }) {
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nom du site">
          <Input value={settings.site.siteName} onChange={(event) => updateSite("siteName", event.target.value)} placeholder="Site JTEKT Irigny" />
        </Field>
        <Field label="Nom de l’application">
          <Input value={settings.site.appName} onChange={(event) => updateSite("appName", event.target.value)} placeholder="CrossDock Trace" />
        </Field>
        <Field label="Logo ou initiales affichées">
          <Input value={settings.site.logoInitials} maxLength={3} onChange={(event) => updateSite("logoInitials", event.target.value.toUpperCase())} placeholder="CT" />
        </Field>
        <label className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700">
          Mode test
          <input type="checkbox" checked={settings.site.demoMode} onChange={(event) => updateSite("demoMode", event.target.checked)} className="h-5 w-5 accent-orange-500" />
        </label>
      </div>

      <div className="rounded-3xl bg-[#15253d] p-5 text-white">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-orange-300">Aperçu</p>
        <div className="mt-5 flex items-center gap-3">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-orange-500 text-lg font-black">{settings.site.logoInitials || "CT"}</span>
          <div>
            <p className="font-black">{settings.site.appName}</p>
            <p className="text-xs text-slate-300">{settings.site.siteName}</p>
          </div>
        </div>
        <div className="mt-5 rounded-2xl bg-white/10 p-3 text-xs text-slate-200">
          {settings.site.demoMode ? "Mode test : stockage local navigateur." : "Mode connecté : prêt pour Supabase."}
        </div>
      </div>
    </div>
  );
}

function CrossDockSettings({ settings, updateCrossDock, updateBay }: {
  settings: AppSettings;
  updateCrossDock: <K extends keyof AppSettings["crossDock"]>(key: K, value: AppSettings["crossDock"][K]) => void;
  updateBay: (id: Bay, patch: Partial<AppSettings["crossDock"]["bays"][number]>) => void;
}) {
  return (
    <div className="grid gap-6">
      <div className="grid gap-3 md:grid-cols-3">
        {settings.crossDock.bays.map((bay) => (
          <div key={bay.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-lg font-black text-ink">{bay.id}</p>
              <input type="checkbox" checked={bay.enabled} onChange={(event) => updateBay(bay.id, { enabled: event.target.checked })} className="h-5 w-5 accent-orange-500" />
            </div>
            <Field label="Libellé">
              <Input value={bay.label} onChange={(event) => updateBay(bay.id, { label: event.target.value })} />
            </Field>
            <div className="mt-3">
              <Field label="Capacité maximale palettes">
                <Input type="number" min={1} value={bay.capacity} onChange={(event) => updateBay(bay.id, { capacity: toPositiveNumber(event) })} />
              </Field>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Seuil alerte orange en heures" hint="Déclenche une vigilance terrain.">
          <Input type="number" min={1} value={settings.crossDock.orangeThresholdHours} onChange={(event) => updateCrossDock("orangeThresholdHours", toPositiveNumber(event))} />
        </Field>
        <Field label="Seuil alerte rouge en heures" hint="Déclenche une action prioritaire.">
          <Input type="number" min={1} value={settings.crossDock.redThresholdHours} onChange={(event) => updateCrossDock("redThresholdHours", toPositiveNumber(event))} />
        </Field>
      </div>
    </div>
  );
}

function OperationsSettings({ settings, updateOperations, updateStatus }: {
  settings: AppSettings;
  updateOperations: <K extends keyof AppSettings["operations"]>(key: K, value: AppSettings["operations"][K]) => void;
  updateStatus: (statusId: StatusSetting["id"], patch: Partial<StatusSetting>) => void;
}) {
  return (
    <div className="grid gap-6">
      <div className="grid gap-4 lg:grid-cols-3">
        <ListEditor title="Fournisseurs" values={settings.operations.suppliers} onChange={(values) => updateOperations("suppliers", values)} placeholder="Ajouter un fournisseur" />
        <ListEditor title="Transporteurs" values={settings.operations.carriers} onChange={(values) => updateOperations("carriers", values)} placeholder="Ajouter un transporteur" />
        <ListEditor title="Destinations" values={settings.operations.destinations} onChange={(values) => updateOperations("destinations", values)} placeholder="Ajouter une destination" />
      </div>

      <div>
        <h3 className="font-black text-ink">Statuts palettes disponibles</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {settings.operations.statuses.map((status) => (
            <label key={status.id} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3">
              <div>
                <p className="text-sm font-bold text-ink">{status.label}</p>
                <p className="text-xs text-slate-400">{status.id}</p>
              </div>
              <input type="checkbox" checked={status.enabled} onChange={(event) => updateStatus(status.id, { enabled: event.target.checked })} className="h-5 w-5 accent-orange-500" />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

function UsersSettings({ settings, updateRole, updateTestProfile }: {
  settings: AppSettings;
  updateRole: (roleId: RoleSetting["id"], patch: Partial<RoleSetting>) => void;
  updateTestProfile: (profileId: TestUserSetting["id"], patch: Partial<TestUserSetting>) => void;
}) {
  return (
    <div className="grid gap-7">
      <section>
        <h3 className="font-black text-ink">Gestion des utilisateurs de test</h3>
        <p className="mt-1 text-sm text-slate-500">Ces profils alimentent la liste déroulante en haut à droite de l’interface.</p>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {settings.users.testProfiles.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm font-semibold text-slate-500 lg:col-span-2">
              Aucun utilisateur configuré.
            </div>
          )}
          {settings.users.testProfiles.map((profile) => (
            <div key={profile.id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-start gap-3">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-navy text-sm font-black text-white">{profile.avatar}</span>
                <div className="grid flex-1 gap-3 sm:grid-cols-[1fr_150px_90px]">
                  <Field label="Nom">
                    <Input value={profile.name} onChange={(event) => updateTestProfile(profile.id, { name: event.target.value })} />
                  </Field>
                  <Field label="Rôle">
                    <Select value={profile.role} onChange={(event) => updateTestProfile(profile.id, { role: event.target.value as TestUserSetting["role"] })}>
                      {Object.entries(roleLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                    </Select>
                  </Field>
                  <Field label="Avatar">
                    <Input value={profile.avatar} maxLength={3} onChange={(event) => updateTestProfile(profile.id, { avatar: event.target.value.toUpperCase() })} />
                  </Field>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h3 className="font-black text-ink">Rôles et droits d’accès</h3>
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          {settings.users.roles.map((role) => (
            <div key={role.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-orange-600"><ShieldCheck className="h-5 w-5" /></span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[.14em] text-slate-400">{role.id}</p>
                  <Input value={role.label} onChange={(event) => updateRole(role.id, { label: event.target.value })} className="mt-1 min-h-10 font-bold" />
                </div>
              </div>
              <div className="mt-4">
                <Field label="Droits d’accès" hint="Un droit par ligne.">
                  <Textarea value={role.rights.join("\n")} onChange={(event) => updateRole(role.id, { rights: linesToArray(event.target.value) })} />
                </Field>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function ExportSettings({ settings, setDraft, updateExportColumn }: {
  settings: AppSettings;
  setDraft: Dispatch<SetStateAction<AppSettings>>;
  updateExportColumn: (columnId: ExportColumnSetting["id"], patch: Partial<ExportColumnSetting>) => void;
}) {
  return (
    <div className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Format export">
          <Select value={settings.exports.format} onChange={(event) => setDraft((current) => ({ ...current, exports: { ...current.exports, format: event.target.value as AppSettings["exports"]["format"] } }))}>
            <option value="csv">CSV</option>
            <option value="excel">Excel</option>
          </Select>
        </Field>
        <div className="rounded-2xl bg-blue-50 p-4 text-sm text-blue-700">
          <p className="font-bold">Compatibilité Excel</p>
          <p className="mt-1">Le mode Excel génère un fichier `.xls` compatible Excel. La structure reste prête pour une future génération `.xlsx` côté API.</p>
        </div>
      </div>

      <div>
        <h3 className="font-black text-ink">Colonnes à inclure</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {settings.exports.columns.map((column) => (
            <label key={column.id} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3">
              <div>
                <p className="text-sm font-bold text-ink">{column.label}</p>
                <p className="text-xs text-slate-400">{column.id}</p>
              </div>
              <input type="checkbox" checked={column.enabled} onChange={(event) => updateExportColumn(column.id, { enabled: event.target.checked })} className="h-5 w-5 accent-orange-500" />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

function ListEditor({ title, values, onChange, placeholder }: { title: string; values: string[]; onChange: (values: string[]) => void; placeholder: string }) {
  const [input, setInput] = useState("");

  const add = () => {
    const value = input.trim();
    if (!value || values.some((item) => item.toLowerCase() === value.toLowerCase())) return;
    onChange([...values, value].sort((a, b) => a.localeCompare(b)));
    setInput("");
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <h3 className="font-black text-ink">{title}</h3>
      <div className="mt-3 flex gap-2">
        <Input value={input} onChange={(event) => setInput(event.target.value)} placeholder={placeholder} onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            add();
          }
        }} />
        <Button type="button" onClick={add} className="px-3">+</Button>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {values.map((value) => (
          <span key={value} className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">
            {value}
            <button type="button" onClick={() => onChange(values.filter((item) => item !== value))} className="text-slate-400 hover:text-red-600">×</button>
          </span>
        ))}
      </div>
    </div>
  );
}

function toPositiveNumber(event: ChangeEvent<HTMLInputElement>) {
  return Math.max(1, Number(event.target.value) || 1);
}

function linesToArray(value: string) {
  return value.split("\n").map((line) => line.trim()).filter(Boolean);
}
