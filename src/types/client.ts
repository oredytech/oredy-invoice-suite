// Client types for address book and transaction history

export interface Client {
  id: string;
  userId: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  postalCode?: string;
  taxNumber?: string;
  website?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ClientWithStats extends Client {
  totalInvoices: number;
  totalAmount: number;
  unpaidAmount: number;
  lastInvoiceDate?: string;
}
