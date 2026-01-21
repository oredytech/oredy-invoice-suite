export type DocumentType = 'facture' | 'proforma' | 'recu';
export type PaymentStatus = 'paid' | 'unpaid';
export type Currency = 'USD' | 'CDF';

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
  paperFormat: string;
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
