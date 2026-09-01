// Document types - expanded to include all commercial document types
export type DocumentType = 
  | 'facture'       // Invoice
  | 'proforma'      // Proforma Invoice
  | 'recu'          // Receipt
  | 'devis'         // Quote/Estimate
  | 'bon_commande'  // Purchase Order
  | 'bon_livraison' // Delivery Note
  | 'avoir'         // Credit Note
  | 'bon_retour';   // Return Note

export type PaymentStatus = 'paid' | 'unpaid' | 'partial' | 'cancelled';
export type Currency = 'USD' | 'CDF';
 
 // Extended currencies for multi-currency support
// Extended currencies for multi-currency support (international + all African currencies)
export type ExtendedCurrency =
  | 'USD' | 'EUR' | 'GBP'
  | 'DZD' | 'AOA' | 'XOF' | 'XAF' | 'BWP' | 'BIF' | 'CVE' | 'KMF' | 'CDF' | 'DJF'
  | 'EGP' | 'ERN' | 'ETB' | 'GMD' | 'GHS' | 'GNF' | 'KES' | 'LSL' | 'LRD' | 'LYD'
  | 'MGA' | 'MWK' | 'MRU' | 'MUR' | 'MAD' | 'MZN' | 'NAD' | 'NGN' | 'RWF' | 'STN'
  | 'SCR' | 'SLE' | 'SOS' | 'ZAR' | 'SSP' | 'SDG' | 'SZL' | 'TZS' | 'TND' | 'UGX'
  | 'ZMW' | 'ZWL';
 
 // Supported languages
export type Language = 'fr' | 'en' | 'es' | 'sw';

 
 // Recurrence frequency
 export type RecurrenceFrequency = 'weekly' | 'monthly' | 'quarterly' | 'yearly';
 
 // Reminder status
 export type ReminderStatus = 'pending' | 'sent' | 'acknowledged';

// Paper formats with dimensions in mm
export type PaperFormat = 
  | 'A4' | 'US_LETTER' | 'A5' | 'LEGAL'
  | 'THERMAL_80' | 'THERMAL_57' | 'A6' | 'DL' | 'HALF_LETTER';

export interface PaperFormatConfig {
  name: string;
  width: number;
  height: number;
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
  isCreditSale?: boolean;
  legalSnapshot?: any | null;
  legalHistoryId?: string | null;
  createdAt: string;
  updatedAt: string;
}
 
 export interface RecurringInvoice {
   id: string;
   userId: string;
   templateId?: string;
   clientName: string;
   clientWebsite?: string;
   clientTVA?: string;
   currency: Currency;
   items: InvoiceItem[];
   note: string;
   frequency: RecurrenceFrequency;
   startDate: string;
   endDate?: string;
   nextDueDate: string;
   isActive: boolean;
   lastGeneratedAt?: string;
   generatedCount: number;
   createdAt: string;
   updatedAt: string;
 }
 
 export interface PaymentReminder {
   id: string;
   invoiceId: string;
   userId: string;
   reminderDate: string;
   status: ReminderStatus;
   message?: string;
   daysOverdue: number;
   createdAt: string;
 }
 
 export interface ExchangeRates {
   USD: number;
   EUR: number;
   GBP: number;
   CDF: number;
   XAF: number;
   XOF: number;
 }
 
export const DOCUMENT_TYPE_LABELS: Record<DocumentType, { fr: string; en: string; es: string }> = {
  facture: { fr: 'Facture', en: 'Invoice', es: 'Factura' },
  proforma: { fr: 'Facture Proforma', en: 'Proforma Invoice', es: 'Factura Proforma' },
  recu: { fr: 'Reçu', en: 'Receipt', es: 'Recibo' },
  devis: { fr: 'Devis', en: 'Quote', es: 'Presupuesto' },
  bon_commande: { fr: 'Bon de Commande', en: 'Purchase Order', es: 'Orden de Compra' },
  bon_livraison: { fr: 'Bon de Livraison', en: 'Delivery Note', es: 'Nota de Entrega' },
  avoir: { fr: 'Avoir', en: 'Credit Note', es: 'Nota de Crédito' },
  bon_retour: { fr: 'Bon de Retour', en: 'Return Note', es: 'Nota de Devolución' },
};

export const DOCUMENT_NUMBER_PREFIXES: Record<DocumentType, string> = {
  facture: 'FAC',
  proforma: 'PRO',
  recu: 'REC',
  devis: 'DEV',
  bon_commande: 'BC',
  bon_livraison: 'BL',
  avoir: 'AV',
  bon_retour: 'BR',
};

export const INVOICE_TRANSLATIONS = {
  fr: {
    invoice: 'Facture', proforma: 'Facture Proforma', receipt: 'Reçu', quote: 'Devis',
    purchaseOrder: 'Bon de Commande', deliveryNote: 'Bon de Livraison', creditNote: 'Avoir', returnNote: 'Bon de Retour',
    date: 'Date', dueDate: "Date d'échéance", validUntil: "Valable jusqu'au", client: 'Client',
    description: 'Description', quantity: 'Quantité', unitPrice: 'Prix unitaire', total: 'Total',
    subtotal: 'Sous-total', paid: 'Payé', unpaid: 'À payer', partial: 'Partiel', cancelled: 'Annulé',
    paymentMethod: 'Mode de paiement', notes: 'Notes', thankYou: 'Merci pour votre confiance!',
    deliveredBy: 'Livré par', receivedBy: 'Reçu par', orderReference: 'Référence commande', returnReason: 'Motif du retour',
    creditSale: 'Vente à crédit',
  },
  en: {
    invoice: 'Invoice', proforma: 'Proforma Invoice', receipt: 'Receipt', quote: 'Quote',
    purchaseOrder: 'Purchase Order', deliveryNote: 'Delivery Note', creditNote: 'Credit Note', returnNote: 'Return Note',
    date: 'Date', dueDate: 'Due Date', validUntil: 'Valid Until', client: 'Client',
    description: 'Description', quantity: 'Quantity', unitPrice: 'Unit Price', total: 'Total',
    subtotal: 'Subtotal', paid: 'Paid', unpaid: 'Unpaid', partial: 'Partial', cancelled: 'Cancelled',
    paymentMethod: 'Payment Method', notes: 'Notes', thankYou: 'Thank you for your business!',
    deliveredBy: 'Delivered by', receivedBy: 'Received by', orderReference: 'Order Reference', returnReason: 'Return Reason',
    creditSale: 'Credit Sale',
  },
  es: {
    invoice: 'Factura', proforma: 'Factura Proforma', receipt: 'Recibo', quote: 'Presupuesto',
    purchaseOrder: 'Orden de Compra', deliveryNote: 'Nota de Entrega', creditNote: 'Nota de Crédito', returnNote: 'Nota de Devolución',
    date: 'Fecha', dueDate: 'Fecha de vencimiento', validUntil: 'Válido hasta', client: 'Cliente',
    description: 'Descripción', quantity: 'Cantidad', unitPrice: 'Precio unitario', total: 'Total',
    subtotal: 'Subtotal', paid: 'Pagado', unpaid: 'Pendiente', partial: 'Parcial', cancelled: 'Cancelado',
    paymentMethod: 'Método de pago', notes: 'Notas', thankYou: '¡Gracias por su confianza!',
    deliveredBy: 'Entregado por', receivedBy: 'Recibido por', orderReference: 'Referencia de pedido', returnReason: 'Motivo de devolución',
    creditSale: 'Venta a crédito',
  },
} as const;
 
 export const CURRENCY_CONFIG: Record<ExtendedCurrency, { symbol: string; name: string; locale: string }> = {
   USD: { symbol: '$', name: 'Dollar américain', locale: 'en-US' },
   EUR: { symbol: '€', name: 'Euro', locale: 'fr-FR' },
   GBP: { symbol: '£', name: 'Livre sterling', locale: 'en-GB' },
   CDF: { symbol: 'FC', name: 'Franc congolais', locale: 'fr-CD' },
   XAF: { symbol: 'FCFA', name: 'Franc CFA (CEMAC)', locale: 'fr-CM' },
   XOF: { symbol: 'FCFA', name: 'Franc CFA (UEMOA)', locale: 'fr-SN' },
 };

// Curve style options
export type CurveStyle = 'wave' | 'arc' | 'zigzag' | 'double-wave' | 'corner-circles' | 'diagonal' | 'none';

export const CURVE_STYLES: { value: CurveStyle; label: string }[] = [
  { value: 'wave', label: 'Vague' },
  { value: 'arc', label: 'Arc' },
  { value: 'zigzag', label: 'Zigzag' },
  { value: 'double-wave', label: 'Double vague' },
  { value: 'corner-circles', label: 'Cercles' },
  { value: 'diagonal', label: 'Diagonale' },
  { value: 'none', label: 'Aucune' },
];

// Signature/stamp position
export type ElementPosition = 'left' | 'center' | 'right';

// Footer alignment
export type FooterAlignment = 'left' | 'center' | 'right';

// Footer info placement
export type FooterInfoPlacement = 'footer' | 'header';

export const FOOTER_ALIGNMENTS: { value: FooterAlignment; label: string }[] = [
  { value: 'left', label: 'Gauche' },
  { value: 'center', label: 'Centré' },
  { value: 'right', label: 'Droite' },
];

// Header layout options
export type HeaderLayout = 'left' | 'center' | 'right' | 'stacked-center' | 'logo-left-text-right' | 'logo-right-text-left';

export const HEADER_LAYOUTS: { value: HeaderLayout; label: string; description: string }[] = [
  { value: 'left', label: 'Gauche', description: 'Logo et texte alignés à gauche' },
  { value: 'center', label: 'Centré', description: 'Logo et texte centrés' },
  { value: 'right', label: 'Droite', description: 'Logo et texte alignés à droite' },
  { value: 'stacked-center', label: 'Empilé centré', description: 'Logo au-dessus du texte, centrés' },
  { value: 'logo-left-text-right', label: 'Logo gauche, texte droite', description: 'Logo à gauche, texte à droite' },
  { value: 'logo-right-text-left', label: 'Logo droite, texte gauche', description: 'Texte à gauche, logo à droite' },
];

// Watermark configuration
export interface WatermarkConfig {
  enabled: boolean;
  text: string;
  color: string;
  opacity: number;
  fontSize: number;
  rotation: number;
  repeat: boolean;
  imageUrl?: string;
  useImage?: boolean;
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
  fontFamily: FontFamily;
  textColor: string;
  headerTextColor: string;
  tableHeaderTextColor: string;
  footerTextColor: string;
  marginTop: number;
  marginBottom: number;
  marginLeft: number;
  marginRight: number;
  headerHeight: number;
  footerHeight: number;
  stampUrl?: string;
  stampSize?: number;
  curveStyle?: CurveStyle;
  signaturePosition?: ElementPosition;
  // Header layout
  headerLayout?: HeaderLayout;
  // Signature/stamp overlap
  signatureStampOverlap?: boolean;
  signatureStampOffsetX?: number;
  signatureStampOffsetY?: number;
  watermark?: WatermarkConfig;
  footerAlignment?: FooterAlignment;
  footerInfoPlacement?: FooterInfoPlacement;
  isAdminTemplate: boolean;
  createdByAdminEmail?: string;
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
