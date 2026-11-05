import { expect, it } from 'vitest';
import { dashboardMetrics } from '@/lib/dashboardMetrics';
import type { Invoice } from '@/types/invoice';
import type { Expense } from '@/hooks/useExpenses';

it('normalizes currencies and separates monthly collected revenue from unpaid documents and expenses', () => {
  const base = { documentType: 'facture', paymentStatus: 'paid', date: '2026-11-01', currency: 'USD', total: 100 };
  const invoices = [base, { ...base, paymentStatus: 'unpaid', currency: 'CDF', total: 25000 },
    { ...base, documentType: 'devis', total: 900 }, { ...base, date: '2026-10-01', total: 50 }] as Invoice[];
  const expenses = [{ amount: 5000, currency: 'CDF', expenseDate: '2026-11-02' }] as Expense[];
  const stats = dashboardMetrics(invoices, expenses, (n, c) => c === 'CDF' ? n / 2500 : n, new Date('2026-11-05'));
  expect(stats.totalInvoiced).toBe(160);
  expect(stats.unpaidInvoices).toBe(10);
  expect(stats.monthlyRevenue).toBe(100);
  expect(stats.monthlyProfit).toBe(98);
  expect(stats.netProfit).toBe(148);
  expect(stats.totalDocuments).toBe(4);
});