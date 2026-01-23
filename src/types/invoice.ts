export type DocumentType = 'facture' | 'proforma' | 'recu';
export type PaymentStatus = 'paid' | 'unpaid';
export type Currency = 'USD' | 'CDF';

// Paper formats with dimensions in mm
export type PaperFormat = 
  // Invoices & Proforma
  | 'A4'           // 210 x 297 mm (International)
  | 'US_LETTER'    // 215.9 x 279.4 mm (North America)
  | 'A5'           // 148 x 210 mm (Compact invoices)
  | 'LEGAL'        // 215.9 x 355.6 mm (US Legal)
  // Receipts
  | 'THERMAL_80'   // 80 mm width (POS)
  | 'THERMAL_57'   // 57 mm width (Card terminals)
  | 'A6'           // 105 x 148 mm (Manual receipts)
  | 'DL'           // 110 x 220 mm (Envelope format)
  | 'HALF_LETTER'; // 140 x 216 mm (US receipts)

export interface PaperFormatConfig {
  name: string;
  width: number;  // in mm
  height: number; // in mm
  category: 'invoice' | 'receipt';
  description: string;
}

export const PAPER_FORMATS: Record<PaperFormat, PaperFormatConfig> = {
  A4: { name: 'A4', width: 210, height: 297, category: 'invoice', description: 'Standard International (Europe, Afrique, Asie)' },
  US_LETTER: { name: 'US Letter', width: 215.9, height: 279.4, category: 'invoice', description: 'Standard Amérique du Nord' },
  A5: { name: 'A5', width: 148, height: 210, category: 'invoice', description: 'Format compact pour factures courtes' },
  LEGAL: { name: 'US Legal', width: 215.9, height: 355.6, category: 'invoice', description: 'États-Unis, facturations complexes' },
  THERMAL_80: { name: 'Thermique 80mm', width: 80, height: 200, category: 'receipt', description: 'Points de vente (POS)' },
  THERMAL_57: { name: 'Thermique 57mm', width: 57, height: 150, category: 'receipt', description: 'Terminaux de paiement' },
  A6: { name: 'A6', width: 105, height: 148, category: 'receipt', description: 'Reçus manuscrits classiques' },
  DL: { name: 'DL', width: 110, height: 220, category: 'receipt', description: 'Format enveloppe, quittances de loyer' },
  HALF_LETTER: { name: 'Half Letter', width: 140, height: 216, category: 'receipt', description: 'Carnets de reçus nord-américains' },
};

export type FontFamily = 'Inter' | 'Poppins' | 'Roboto' | 'Open Sans' | 'Montserrat';

export const FONT_FAMILIES: { value: FontFamily; label: string }[] = [
  { value: 'Inter', label: 'Inter (Moderne)' },
  { value: 'Poppins', label: 'Poppins (Élégant)' },
  { value: 'Roboto', label: 'Roboto (Classique)' },
  { value: 'Open Sans', label: 'Open Sans (Lisible)' },
  { value: 'Montserrat', label: 'Montserrat (Professionnel)' },
];

export interface InvoiceItem {
  id: string;
  designation: string;
  description?: string;
  priceHT: number;
  quantity: number;
  sortOrder: number;
}

export interface Invoice {
  id: string;
  userId: string;
  templateId?: string;
  documentType: DocumentType;
  invoiceNumber: string;
  clientName: string;
  clientWebsite?: string;
  clientTVA?: string;
  paymentStatus: PaymentStatus;
  items: InvoiceItem[];
  currency: Currency;
  date: string;
  paymentMethod: string;
  note: string;
  total: number;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentTemplate {
  id: string;
  userId: string;
  name: string;
  documentType: DocumentType;
  logoUrl?: string;
  signatureUrl?: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  headerBgColor: string;
  paperFormat: PaperFormat;
  showCurves: boolean;
  showFooter: boolean;
  footerWebsite?: string;
  footerPhone?: string;
  footerEmail?: string;
  headerTitle?: string;
  customNumberPrefix: string;
  nextInvoiceNumber: number;
  signatureSize: number;
  logoSize: number;
  isDefault: boolean;
  // New customization options
  fontFamily: FontFamily;
  marginTop: number;
  marginBottom: number;
  marginLeft: number;
  marginRight: number;
  headerHeight: number;
  footerHeight: number;
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  id: string;
  userId: string;
  companyName?: string;
  companyWebsite?: string;
  companyPhone?: string;
  companyEmail?: string;
  createdAt: string;
  updatedAt: string;
}
