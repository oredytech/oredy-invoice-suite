import { expect, it } from 'vitest';
import { clientMoneyStats } from '@/lib/clientStats';
import type { Invoice } from '@/types/invoice';

const toUsd = (n: number, c: string) => (c === 'CDF' ? n / 2800 : n);
const inv = (p: Partial<Invoice>) => ({ clientName: 'Oredy', documentType: 'facture', paymentStatus: 'paid', currency: 'USD', total: 100, date: '2026-11-01', ...p }) as Invoice;

it('converts CDF invoices before adding them to the USD total', () => {
  const s = clientMoneyStats('Oredy', [inv({}), inv({ currency: 'CDF', total: 280000 })], toUsd);
  expect(s.totalAmount).toBe(200);
});

it('ignores proformas, quotes and cancelled invoices', () => {
  const s = clientMoneyStats('Oredy', [inv({}), inv({ documentType: 'proforma', total: 150 }), inv({ documentType: 'devis' }), inv({ paymentStatus: 'cancelled' })], toUsd);
  expect(s.totalInvoices).toBe(1);
  expect(s.totalAmount).toBe(100);
});

it('counts partial invoices as unpaid minus the advance received', () => {
  const s = clientMoneyStats('Oredy', [inv({ paymentStatus: 'partial', total: 300, advanceAmount: 100 }), inv({ paymentStatus: 'unpaid', total: 50 })], toUsd);
  expect(s.unpaidAmount).toBe(250);
});

it('matches the client name regardless of case and spaces', () => {
  const s = clientMoneyStats('oredy ', [inv({ clientName: ' OREDY' })], toUsd);
  expect(s.totalInvoices).toBe(1);
});
