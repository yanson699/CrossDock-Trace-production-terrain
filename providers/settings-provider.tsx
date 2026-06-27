"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { defaultSettings, mergeSettings, SETTINGS_STORAGE_KEY, type AppSettings } from "@/lib/settings";

interface SettingsContextValue {
  settings: AppSettings;
  loaded: boolean;
  saveSettings: (nextSettings: AppSettings) => void;
  resetSettings: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (stored) {
      try {
        setSettings(mergeSettings(JSON.parse(stored)));
      } catch {
        setSettings(defaultSettings);
      }
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  }, [loaded, settings]);

  const saveSettings = useCallback((nextSettings: AppSettings) => {
    setSettings({ ...nextSettings, updatedAt: new Date().toISOString() });
  }, []);

  const resetSettings = useCallback(() => {
    setSettings({ ...defaultSettings, updatedAt: new Date().toISOString() });
  }, []);

  const value = useMemo(() => ({ settings, loaded, saveSettings, resetSettings }), [settings, loaded, saveSettings, resetSettings]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const value = useContext(SettingsContext);
  if (!value) throw new Error("useSettings must be used inside SettingsProvider");
  return value;
}
