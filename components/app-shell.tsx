"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Bell, BotMessageSquare, Boxes, ChevronDown, CircleAlert, ClipboardPlus, Download, FileClock, Gauge, LogOut, Menu, QrCode, Settings, ShieldCheck, Truck, Users, X } from "lucide-react";
import { roleLabels } from "@/lib/settings";
import { useSettings } from "@/providers/settings-provider";
import { useTraceability } from "@/providers/traceability-provider";

const nav = [
  { label: "Vue d’ensemble", href: "/", icon: Gauge },
  { label: "Agent IA", href: "/agent-ia", icon: BotMessageSquare },
  { label: "Nouvelle réception", href: "/receptions/nouvelle", icon: ClipboardPlus },
  { label: "Palettes en stock", href: "/stock", icon: Boxes },
  { label: "Scanner QR", href: "/scan", icon: QrCode },
  { label: "Nouvelle expédition", href: "/expeditions/nouvelle", icon: Truck },
  { label: "Litiges", href: "/litiges", icon: CircleAlert },
  { label: "Historique", href: "/historique", icon: FileClock },
  { label: "Téléchargements", href: "/telechargements", icon: Download },
];

const mobileNav = [nav[0], nav[3], nav[4], nav[2], nav[5]];

function isActivePath(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/stock") return pathname.startsWith("/stock") || pathname.startsWith("/palettes");
  return pathname.startsWith(href.split("/nouvelle")[0]);
}

function Logo() {
  const { settings } = useSettings();
  const appName = settings.site.appName.trim() || "CrossDock Trace";
  const [primary, ...rest] = appName.split(/\s+/);
  const secondary = rest.join(" ") || "TRACE";

  return (
    <Link href="/" className="flex items-center gap-3">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-orange-500 text-sm font-black text-white shadow-lg shadow-orange-500/20">
        {settings.site.logoInitials.slice(0, 3).toUpperCase() || "CT"}
      </span>
      <span>
        <span className="block text-[17px] font-extrabold tracking-tight text-white">{primary}</span>
        <span className="-mt-1 block text-xs font-semibold uppercase tracking-[.2em] text-orange-400">{secondary}</span>
      </span>
    </Link>
  );
}

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { disputes } = useTraceability();
  const openCount = disputes.filter((item) => item.status !== "resolu").length;

  return (
    <nav className="grid gap-1">
      {nav.map((item) => {
        const active = isActivePath(pathname, item.href);
        const Icon = item.icon;

        return (
          <Link key={item.href} href={item.href} onClick={onNavigate} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition ${active ? "bg-white/10 text-white" : "text-slate-300 hover:bg-white/5 hover:text-white"}`}>
            <Icon className={`h-[18px] w-[18px] ${active ? "text-orange-400" : ""}`} />
            <span className="flex-1">{item.label}</span>
            {item.href === "/litiges" && openCount > 0 && <span className="rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-bold text-white">{openCount}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

function FooterLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const footerItems = [
    { label: "Utilisateurs", href: "/utilisateurs", icon: Users },
    { label: "Paramètres", href: "/parametres", icon: Settings },
  ];

  return (
    <div className="grid gap-1 border-t border-white/10 pt-4">
      {footerItems.map((item) => {
        const active = pathname.startsWith(item.href);
        const Icon = item.icon;

        return (
          <Link key={item.href} href={item.href} onClick={onNavigate} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition ${active ? "bg-white/10 text-white" : "text-slate-300 hover:bg-white/5 hover:text-white"}`}>
            <Icon className={`h-[18px] w-[18px] ${active ? "text-orange-400" : ""}`} />
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { connected } = useTraceability();
  const { settings, saveSettings } = useSettings();
  const testModeActive = settings.site.demoMode || !connected;
  const activeUser = useMemo(
    () => settings.users.testProfiles.find((profile) => profile.id === settings.users.activeTestUserId) ?? settings.users.testProfiles[0],
    [settings.users.activeTestUserId, settings.users.testProfiles],
  );

  const selectUser = (userId: string) => {
    saveSettings({ ...settings, users: { ...settings.users, activeTestUserId: userId } });
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/connexion");
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-[#15253d] px-4 py-6 lg:flex">
        <div className="px-2"><Logo /></div>
        <div className="my-7 h-px bg-white/10" />
        <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[.16em] text-slate-500">Opérations</p>
        <NavItems />
        <div className="mt-auto"><FooterLinks /></div>
        <div className="mt-4 flex items-center gap-3 rounded-xl bg-white/5 p-3">
          <span className={`h-2 w-2 rounded-full ${testModeActive ? "bg-amber-400" : "bg-emerald-400"}`} />
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">{testModeActive ? "Mode test" : "Supabase connecté"}</p>
            <p className="truncate text-[10px] text-slate-400">{testModeActive ? "Données locales" : "Synchronisation active"}</p>
          </div>
        </div>
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button aria-label="Fermer le menu" className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <aside className="relative flex h-full w-[min(86vw,320px)] flex-col bg-[#15253d] p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <Logo />
              <button onClick={() => setOpen(false)} className="grid h-10 w-10 place-items-center rounded-xl text-slate-300 hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="my-6 h-px bg-white/10" />
            <NavItems onNavigate={() => setOpen(false)} />
            <div className="mt-auto"><FooterLinks onNavigate={() => setOpen(false)} /></div>
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <button onClick={() => setOpen(true)} className="grid h-10 w-10 place-items-center rounded-xl text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Ouvrir le menu">
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden items-center gap-2 text-sm text-slate-500 lg:flex">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            <span>{settings.site.siteName}</span>
            <ChevronDown className="h-4 w-4" />
          </div>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <button className="relative grid h-10 w-10 place-items-center rounded-xl text-slate-500 hover:bg-slate-100" aria-label="Notifications">
              <Bell className="h-5 w-5" />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full border-2 border-white bg-orange-500" />
            </button>
            <div className="h-7 w-px bg-slate-200" />
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-navy text-xs font-bold text-white">{activeUser?.avatar ?? "OP"}</span>
              <div className="hidden sm:block">
                {settings.users.testProfiles.length ? (
                  <select value={activeUser?.id ?? ""} onChange={(event) => selectUser(event.target.value)} className="max-w-56 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-ink outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100">
                    {settings.users.testProfiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}
                  </select>
                ) : (
                  <p className="text-xs font-semibold text-ink">Aucun utilisateur configuré</p>
                )}
                <p className="mt-0.5 text-[10px] text-slate-500">{activeUser ? roleLabels[activeUser.role] : "Opérateur"}</p>
              </div>
              <ChevronDown className="hidden h-4 w-4 text-slate-400 sm:block" />
            </div>
            <button onClick={logout} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-red-600" title="Déconnexion">
              <LogOut className="h-4 w-4" />
              <span className="hidden xl:inline">Déconnexion</span>
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-[1500px] px-4 py-6 pb-28 sm:px-6 sm:py-8 lg:px-8 lg:pb-10">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white/95 px-2 pb-[max(.45rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl lg:hidden">
        {mobileNav.map((item) => {
          const Icon = item.icon;
          const active = isActivePath(pathname, item.href);

          return (
            <Link key={item.href} href={item.href} className={`flex flex-col items-center gap-1 rounded-lg py-1.5 text-[10px] font-semibold ${active ? "text-orange-600" : "text-slate-500"}`}>
              <Icon className="h-5 w-5" />
              <span className="max-w-[68px] truncate">{item.label.replace("Nouvelle ", "")}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
