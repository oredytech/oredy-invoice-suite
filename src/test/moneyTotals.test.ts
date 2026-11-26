import { describe, it, expect } from 'vitest';
import { invoiceMoneyTotals, collectedAmount, monthlySubscriptionRevenue } from '@/lib/moneyTotals';

const rate = (v: number, c: string) => (c === 'CDF' ? v / 2800 : v);

describe('money totals', () => {
  it('ignores proformas and cancelled invoices', () => {
    const t = invoiceMoneyTotals([
      { documentType: 'facture', paymentStatus: 'unpaid', total: 100, currency: 'USD' },
      { documentType: 'proforma', paymentStatus: 'unpaid', total: 500, currency: 'USD' },
      { documentType: 'facture', paymentStatus: 'cancelled', total: 300, currency: 'USD' },
    ] as any, rate);
    expect(t.invoiced).toBe(100);
  });
  it('counts the advance as collected and deducts it from unpaid', () => {
    const inv = { documentType: 'facture', paymentStatus: 'partial', total: 100, currency: 'USD', advanceAmount: 40 } as any;
    expect(collectedAmount(inv)).toBe(40);
    expect(invoiceMoneyTotals([inv], rate).unpaid).toBe(60);
  });
  it('converts currencies before adding subscriptions', () => {
    expect(monthlySubscriptionRevenue([
      { isActive: true, amount: 10, currency: 'USD', frequency: 'monthly' },
      { isActive: true, amount: 28000, currency: 'CDF', frequency: 'monthly' },
      { isActive: true, amount: 120, currency: 'USD', frequency: 'yearly' },
    ], rate)).toBe(30);
  });
});
