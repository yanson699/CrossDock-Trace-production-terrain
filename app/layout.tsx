import type { Metadata } from "next";
import "./globals.css";
import { RootFrame } from "@/components/root-frame";
import { SettingsProvider } from "@/providers/settings-provider";
import { TraceabilityProvider } from "@/providers/traceability-provider";

export const metadata: Metadata = {
  title: "CrossDock Trace",
  description: "Traçabilité des palettes du flux cross-dock JTEKT",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body><SettingsProvider><TraceabilityProvider><RootFrame>{children}</RootFrame></TraceabilityProvider></SettingsProvider></body></html>;
}
