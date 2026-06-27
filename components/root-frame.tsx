"use client";

import { usePathname } from "next/navigation";
import { AppShell } from "@/components/app-shell";

export function RootFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/connexion") return <>{children}</>;
  return <AppShell>{children}</AppShell>;
}
