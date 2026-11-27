import { describe, expect, it } from 'vitest';
import { debtStatusForInvoice, invoiceDebtBalance } from '@/lib/invoiceDebt';

describe('invoice-linked debt', () => {
  it('uses the advance as the amount already paid on the linked debt', () => {
    expect(invoiceDebtBalance({ total: 100, advanceAmount: 30, paymentStatus: 'partial' })).toEqual({
      totalAmount: 100, paidAmount: 30, remainingAmount: 70,
    });
  });

  it('updates the remaining debt when the invoice advance changes', () => {
    expect(invoiceDebtBalance({ total: 100, advanceAmount: 60, paymentStatus: 'partial' }).remainingAmount).toBe(40);
  });

  it('closes the linked debt when the invoice is fully paid', () => {
    const balance = invoiceDebtBalance({ total: 100, advanceAmount: 40, paymentStatus: 'paid' });
    expect(balance).toEqual({ totalAmount: 100, paidAmount: 100, remainingAmount: 0 });
    expect(debtStatusForInvoice(balance.remainingAmount, balance.paidAmount, '2026-01-01')).toBe('paid');
  });
});
