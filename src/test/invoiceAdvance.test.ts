import { describe, it, expect } from 'vitest';
import { computeInvoiceBalance, statusWithAdvance, amountDue } from '@/lib/invoiceAdvance';

describe('invoice advance', () => {
  it('remaining = total - advance', () => {
    expect(computeInvoiceBalance(1000, 300).remaining).toBe(700);
  });
  it('advance cannot exceed the total', () => {
    const b = computeInvoiceBalance(500, 800);
    expect(b.advance).toBe(500);
    expect(b.remaining).toBe(0);
    expect(b.exceeded).toBe(true);
  });
  it('a partial advance marks the invoice as partial', () => {
    expect(statusWithAdvance('unpaid', 1000, 300)).toBe('partial');
  });
  it('a full advance marks the invoice as paid', () => {
    expect(statusWithAdvance('unpaid', 1000, 1000)).toBe('paid');
  });
  it('no advance keeps it unpaid', () => {
    expect(statusWithAdvance('partial', 1000, 0)).toBe('unpaid');
  });
  it('payment link asks only for the remaining amount', () => {
    expect(amountDue({ total: 120, advanceAmount: 20, paymentStatus: 'partial' })).toBe(100);
    expect(amountDue({ total: 120, advanceAmount: 0, paymentStatus: 'paid' })).toBe(0);
  });
});
