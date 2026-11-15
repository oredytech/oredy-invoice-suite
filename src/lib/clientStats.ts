import type { Invoice } from '@/types/invoice';
import { amountDue } from '@/lib/invoiceAdvance';

export interface ClientMoneyStats {
  totalInvoices: number;
  /** Billed on real invoices, converted to the display currency. */
  totalAmount: number;
  /** Still to collect (advances deducted), converted to the display currency. */
  unpaidAmount: number;
  lastInvoiceDate?: string;
}

const key = (name?: string) => (name || '').trim().toLowerCase();

/**
 * Money totals for one client. Only real invoices count (no quotes, proformas,
 * receipts…), cancelled ones are ignored, every currency is converted before
 * adding, and the unpaid part deducts any advance already received.
 */
export function clientMoneyStats(
  clientName: string,
  invoices: Invoice[],
  value: (amount: number, currency: string) => number,
): ClientMoneyStats {
  const name = key(clientName);
  const bills = invoices.filter(i =>
    key(i.clientName) === name && i.documentType === 'facture' && i.paymentStatus !== 'cancelled');
  const round = (n: number) => Math.round(n * 100) / 100;
  const last = bills.map(i => i.date).filter(Boolean).sort().at(-1);
  return {
    totalInvoices: bills.length,
    totalAmount: round(bills.reduce((s, i) => s + value(Number(i.total) || 0, i.currency), 0)),
    unpaidAmount: round(bills.reduce((s, i) => s + value(amountDue(i), i.currency), 0)),
    lastInvoiceDate: last,
  };
}
