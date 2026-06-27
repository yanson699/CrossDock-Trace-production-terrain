import type { Bay, PalletStatus } from "./types";
import { statusLabels } from "./types";

export type RoleKey = "prestataire" | "jtekt" | "admin";
export type ExportFormat = "csv" | "excel";

export interface BaySetting {
  id: Bay;
  label: string;
  capacity: number;
  enabled: boolean;
}

export interface RoleSetting {
  id: RoleKey;
  label: string;
  rights: string[];
}

export interface TestUserSetting {
  id: string;
  name: string;
  role: RoleKey;
  avatar: string;
}

export interface StatusSetting {
  id: PalletStatus;
  label: string;
  enabled: boolean;
}

export interface ExportColumnSetting {
  id: string;
  label: string;
  enabled: boolean;
}

export interface AppSettings {
  site: {
    siteName: string;
    appName: string;
    logoInitials: string;
    demoMode: boolean;
  };
  crossDock: {
    bays: BaySetting[];
    orangeThresholdHours: number;
    redThresholdHours: number;
  };
  operations: {
    suppliers: string[];
    carriers: string[];
    destinations: string[];
    statuses: StatusSetting[];
  };
  users: {
    activeTestUserId: string;
    testProfiles: TestUserSetting[];
    roles: RoleSetting[];
  };
  exports: {
    format: ExportFormat;
    columns: ExportColumnSetting[];
  };
  updatedAt: string;
}

export const SETTINGS_STORAGE_KEY = "crossdock-trace-settings-v1";

export const defaultTestProfiles: TestUserSetting[] = [];

export const defaultSettings: AppSettings = {
  site: {
    siteName: "Site JTEKT Irigny",
    appName: "CrossDock Trace",
    logoInitials: "CT",
    demoMode: false,
  },
  crossDock: {
    bays: [
      { id: "JAPA", label: "Travée JAPA", capacity: 18, enabled: true },
      { id: "JAPL", label: "Travée JAPL", capacity: 18, enabled: true },
      { id: "JADI", label: "Travée JADI", capacity: 14, enabled: true },
    ],
    orangeThresholdHours: 24,
    redThresholdHours: 48,
  },
  operations: {
    suppliers: [],
    carriers: [],
    destinations: [],
    statuses: Object.entries(statusLabels).map(([id, label]) => ({ id: id as PalletStatus, label, enabled: true })),
  },
  users: {
    activeTestUserId: "",
    testProfiles: defaultTestProfiles,
    roles: [
      {
        id: "prestataire",
        label: "Prestataire",
        rights: ["Créer une réception", "Créer une expédition", "Déclarer un litige", "Scanner une palette"],
      },
      {
        id: "jtekt",
        label: "JTEKT",
        rights: ["Consulter le dashboard", "Consulter l’historique", "Exporter les données", "Suivre les litiges"],
      },
      {
        id: "admin",
        label: "Admin",
        rights: ["Gérer les utilisateurs", "Modifier les paramètres", "Administrer les rôles", "Accès complet"],
      },
    ],
  },
  exports: {
    format: "csv",
    columns: [
      { id: "code", label: "Identifiant palette", enabled: true },
      { id: "supplier", label: "Fournisseur", enabled: true },
      { id: "receivedAt", label: "Date réception", enabled: true },
      { id: "articleReference", label: "Référence article", enabled: true },
      { id: "quantity", label: "Quantité", enabled: true },
      { id: "condition", label: "État palette", enabled: true },
      { id: "carrier", label: "Transporteur", enabled: true },
      { id: "deliveryNote", label: "Numéro BL", enabled: true },
      { id: "bay", label: "Travée", enabled: true },
      { id: "status", label: "Statut", enabled: true },
    ],
  },
  updatedAt: new Date().toISOString(),
};

export const roleLabels: Record<RoleKey, string> = {
  prestataire: "Prestataire",
  jtekt: "JTEKT",
  admin: "Admin",
};

const deprecatedTestProfileIds = new Set([
  "jtekt-logistique",
  "jtekt-approvisionnement",
  "prestataire-cross-dock",
  "administrateur",
]);

function normalizeSuppliers(suppliers?: string[]) {
  const source = suppliers ?? defaultSettings.operations.suppliers;
  return Array.from(new Set(source.map((supplier) => supplier.trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b));
}

export function mergeSettings(partial: Partial<AppSettings>): AppSettings {
  const mergedUsers = {
    ...defaultSettings.users,
    ...partial.users,
    roles: partial.users?.roles ?? defaultSettings.users.roles,
    testProfiles: (partial.users?.testProfiles ?? defaultSettings.users.testProfiles).filter((profile) => !deprecatedTestProfileIds.has(profile.id)),
  };

  const activeExists = mergedUsers.testProfiles.some((profile) => profile.id === mergedUsers.activeTestUserId);
  if (!activeExists) mergedUsers.activeTestUserId = mergedUsers.testProfiles[0]?.id ?? "";

  const operations = {
    ...defaultSettings.operations,
    ...partial.operations,
    suppliers: normalizeSuppliers(partial.operations?.suppliers),
  };

  return {
    ...defaultSettings,
    ...partial,
    site: { ...defaultSettings.site, ...partial.site },
    crossDock: { ...defaultSettings.crossDock, ...partial.crossDock },
    operations,
    users: mergedUsers,
    exports: { ...defaultSettings.exports, ...partial.exports },
    updatedAt: partial.updatedAt ?? defaultSettings.updatedAt,
  };
}
