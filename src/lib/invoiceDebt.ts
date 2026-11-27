import { computeInvoiceBalance } from '@/lib/invoiceAdvance';
import type { Invoice } from '@/types/invoice';

/** Keep a credit-sale debt aligned with the invoice total and money already received. */
export function invoiceDebtBalance(invoice: Pick<Invoice, 'total' | 'advanceAmount' | 'paymentStatus'>) {
  const balance = computeInvoiceBalance(invoice.total, invoice.advanceAmount);
  const paidAmount = invoice.paymentStatus === 'paid' ? balance.total : balance.advance;
  const remainingAmount = invoice.paymentStatus === 'paid'
    ? 0
    : Math.round((balance.total - paidAmount) * 100) / 100;
  return { totalAmount: balance.total, paidAmount, remainingAmount };
}

export function debtStatusForInvoice(remainingAmount: number, paidAmount: number, dueDate: string, today = new Date().toISOString().slice(0, 10)) {
  if (remainingAmount <= 0) return 'paid' as const;
  if (paidAmount > 0) return 'partial' as const;
  return dueDate < today ? 'overdue' as const : 'pending' as const;
}
