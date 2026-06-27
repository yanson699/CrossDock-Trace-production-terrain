export type PalletStatus =
  | "recue"
  | "en_attente"
  | "prete"
  | "expediee"
  | "ajout_manuel_hors_stock"
  | "litige"
  | "retard"
  | "annulee";

export type PalletCondition = "conforme" | "abimee" | "litige";
export type Bay = "JAPA" | "JAPL" | "JADI";

export interface Pallet {
  id: string;
  code: string;
  supplier: string;
  receivedAt: string;
  articleReference: string;
  quantity: number;
  items?: PalletContentLine[];
  condition: PalletCondition;
  disputePhoto?: string;
  carrier: string;
  deliveryNote: string;
  bay: Bay;
  status: PalletStatus;
  receptionId?: string;
  receptionNumber?: string;
  expeditionId?: string;
  expeditionNumber?: string;
  destination?: string;
  createdAt?: string;
  shippedAt?: string;
  manualOutOfStock?: boolean;
}

export interface Shipment {
  id: string;
  destination: string;
  departedAt: string;
  carrier: string;
  tourNumber: string;
  palletIds: string[];
  operatorValidation: boolean;
  comment?: string;
  number?: string;
  status?: OperationStatus;
  deliveryNote?: string;
}

export interface Dispute {
  id: string;
  palletId: string;
  type: string;
  description: string;
  photo?: string;
  createdAt: string;
  status: "ouvert" | "en_cours" | "resolu";
}

export interface ReceptionInput {
  supplier: string;
  palletCount: number;
  articleReference: string;
  quantity: number;
  condition: PalletCondition;
  disputePhoto?: string;
  carrier: string;
  deliveryNote: string;
  bay: Bay;
}

export interface ShipmentInput {
  destination: string;
  departedAt: string;
  carrier: string;
  tourNumber: string;
  palletIds: string[];
  operatorValidation: boolean;
  comment?: string;
}

export type OperationStatus = "brouillon" | "en_cours" | "validee" | "annulee";

export interface PalletContentLine {
  id: string;
  reference: string;
  quantity: number | "";
  condition?: PalletCondition;
  comments?: string;
}

export interface ReferenceLine {
  id: string;
  reference: string;
  palletCount: number | "";
  quantity: number | "";
  condition?: PalletCondition;
  comments?: string;
  contents?: PalletContentLine[];
}

export interface SupplierLine {
  id: string;
  supplier: string;
  references: ReferenceLine[];
}

export interface ReceptionRecord {
  id: string;
  number: string;
  status: OperationStatus;
  createdAt: string;
  updatedAt: string;
  validatedAt?: string;
  cancelledAt?: string;
  deliveryNote: string;
  carrier: string;
  bay: Bay;
  comments?: string;
  suppliers: SupplierLine[];
  palletIds: string[];
}

export interface ExpeditionRecord {
  id: string;
  number: string;
  status: OperationStatus;
  createdAt: string;
  updatedAt: string;
  validatedAt?: string;
  cancelledAt?: string;
  destination: string;
  deliveryNote: string;
  carrier: string;
  tourNumber: string;
  comments?: string;
  suppliers: SupplierLine[];
  palletIds: string[];
}

export interface AuditLog {
  id: string;
  createdAt: string;
  action: string;
  entityType: "auth" | "reception" | "expedition" | "document" | "export" | "user" | "system";
  entityId?: string;
  user: string;
  details?: string;
}

export interface OperationTotals {
  supplierCount: number;
  palletCount: number;
  quantity: number;
  referenceCount: number;
}

export type GeneratedDocumentType = "delivery_note" | "reception_report";
export type GeneratedDocumentStatus = "genere" | "archive";

export interface GeneratedDocument {
  id: string;
  type: GeneratedDocumentType;
  number: string;
  title: string;
  createdAt: string;
  relatedType: "expedition" | "reception";
  relatedId: string;
  status: GeneratedDocumentStatus;
  payload: {
    siteSender?: string;
    siteRecipient?: string;
    origin?: string;
    receptionSite?: string;
    carrier?: string;
    reference?: string;
    palletCount: number;
    packagingType?: string;
    comments?: string;
    operatorCode?: string;
    palletCodes: string[];
    suppliers?: Array<{
      supplier: string;
      references: Array<{
        reference: string;
        palletCount: number;
        quantity: number;
        condition?: string;
        comments?: string;
        contents?: Array<{ reference: string; quantity: number; condition?: string; comments?: string }>;
      }>;
      palletTotal: number;
      quantityTotal: number;
    }>;
    totalQuantity?: number;
    disputeSummary?: string;
    conformityStatus?: string;
  };
}

export const statusLabels: Record<PalletStatus, string> = {
  recue: "Reçue",
  en_attente: "En attente",
  prete: "Prête",
  expediee: "Expédiée",
  ajout_manuel_hors_stock: "Ajout manuel hors stock",
  litige: "Litige",
  retard: "En retard",
  annulee: "Annulée",
};

export const conditionLabels: Record<PalletCondition, string> = {
  conforme: "Conforme",
  abimee: "Abîmée",
  litige: "Litige",
};
