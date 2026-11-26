import type { PaymentStatus } from '@/types/invoice';

/**
 * Advance (acompte) on an invoice: the client already paid part of the total.
 * The advance is clamped between 0 and the total; the balance due is computed.
 */
export const computeInvoiceBalance = (total: number, advance?: number | null) => {
  const safeTotal = Math.max(0, Number(total) || 0);
  const raw = Math.max(0, Number(advance) || 0);
  const advanceAmount = Math.min(raw, safeTotal);
  const remaining = Math.round((safeTotal - advanceAmount) * 100) / 100;
  return { total: safeTotal, advance: advanceAmount, remaining, exceeded: raw > safeTotal };
};

/**
 * Status derived from the advance: a full advance means paid, a partial one
 * means partial. Without an advance, the chosen status is kept.
 */
export const statusWithAdvance = (chosen: PaymentStatus, total: number, advance?: number | null): PaymentStatus => {
  if (chosen === 'paid' || chosen === 'cancelled') return chosen;
  const { advance: a, remaining } = computeInvoiceBalance(total, advance);
  if (a <= 0) return chosen === 'partial' ? 'unpaid' : chosen;
  return remaining <= 0 ? 'paid' : 'partial';
};

/** Amount still to collect (used for payment links and reminders). */
export const amountDue = (inv: { total: number; advanceAmount?: number | null; paymentStatus?: PaymentStatus }) => {
  if (inv.paymentStatus === 'paid' || inv.paymentStatus === 'cancelled') return 0;
  return computeInvoiceBalance(inv.total, inv.advanceAmount).remaining;
};

/** Preserve advances even after a document is marked fully paid. */
export function invoicePayment(total: number, advance: number, chosen: PaymentStatus) {
  const balance = computeInvoiceBalance(total, advance);
  const paymentStatus = statusWithAdvance(chosen, total, balance.advance);
  return { ...balance, remaining: paymentStatus === 'paid' ? 0 : balance.remaining, paymentStatus };
}
