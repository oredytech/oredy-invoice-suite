export type DocumentType = 'facture' | 'proforma' | 'recu';
export type PaymentStatus = 'paid' | 'unpaid';
export type Currency = 'USD' | 'CDF';

export interface InvoiceItem {
  id: string;
  designation: string;
  priceHT: number;
}

export interface Invoice {
  id: string;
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
}

export interface DashboardStats {
  totalInvoiced: number;
  unpaidInvoices: number;
  monthlyRevenue: number;
  totalDocuments: number;
}
