import { describe, expect, it } from 'vitest';
import { filterReminderPayments, reminderPaymentCategory, reminderPaymentTotals, type ReminderPayment } from '@/lib/reminderPayments';

const payment = (overrides: Partial<ReminderPayment>): ReminderPayment => ({ id: 'request', amount: 10, currency: 'USD', completed_at: '2026-11-29T07:00:00Z', created_at: '2026-11-28T07:00:00Z', description: null, recipient_name: null, client_phone: null, reference: null, invoice_id: null, debt_id: null, ...overrides });

describe('paiements des rappels de tous les modules', () => {
  const rows = [
    payment({ id: 'subscription', reference: 'ABO-Hébergement', amount: 92, invoice_id: 'subscription-invoice' }),
    payment({ id: 'debt', debt_id: 'debt-id', reference: 'Cahiers' }),
    payment({ id: 'invoice', invoice_id: 'invoice-id', reference: 'FAC-2026-01', amount: 30 }),
    payment({ id: 'rent', reference: 'LOYER-2026-11', amount: 150 }),
    payment({ id: 'other', amount: 50000, currency: 'CDF' }),
  ];
  it('inclut les dettes même sans référence abonnement', () => {
    expect(filterReminderPayments(rows, 'debt').map(r => r.id)).toEqual(['debt']);
  });
  it('conserve les abonnements même lorsqu’une facture est liée', () => {
    expect(filterReminderPayments(rows, 'subscription').map(r => r.id)).toEqual(['subscription']);
  });
  it('inclut les paiements de factures', () => {
    expect(filterReminderPayments(rows, 'invoice').map(r => r.id)).toEqual(['invoice']);
  });
  it('inclut les paiements de loyers', () => {
    expect(filterReminderPayments(rows, 'rent').map(r => r.id)).toEqual(['rent']);
  });
  it('inclut aussi les liens sans catégorie connue', () => {
    expect(filterReminderPayments(rows, 'all').map(r => r.id)).toEqual(['subscription', 'debt', 'invoice', 'rent', 'other']);
  });
  it('privilégie le lien réel de dette plutôt que son texte libre', () => {
    expect(reminderPaymentCategory(payment({ debt_id: 'debt-id', reference: 'ABO-Service à crédit' }))).toBe('debt');
  });
  it('calcule les totaux séparément par devise', () => {
    expect(reminderPaymentTotals(rows)).toEqual([['USD', 282], ['CDF', 50000]]);
  });
  it('ne compte que la catégorie sélectionnée dans son total', () => {
    expect(reminderPaymentTotals(filterReminderPayments(rows, 'debt'))).toEqual([['USD', 10]]);
  });
});