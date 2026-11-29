import type { Tables } from '@/integrations/supabase/types';

export type ReminderPayment = Pick<Tables<'payment_requests'>,
  'id' | 'amount' | 'currency' | 'completed_at' | 'created_at' | 'description' | 'recipient_name' | 'client_phone' | 'reference' | 'invoice_id' | 'debt_id'>;

export const PAYMENT_CATEGORIES = [
  { value: 'all', label: 'Tous les paiements' },
  { value: 'subscription', label: 'Abonnements' },
  { value: 'debt', label: 'Dettes' },
  { value: 'invoice', label: 'Factures' },
  { value: 'rent', label: 'Loyers' },
  { value: 'other', label: 'Autres' },
] as const;
export type PaymentCategory = typeof PAYMENT_CATEGORIES[number]['value'];

export function reminderPaymentCategory(row: Pick<ReminderPayment, 'reference' | 'debt_id' | 'invoice_id'>): Exclude<PaymentCategory, 'all'> {
  // Explicit links take priority over free-form references on debt requests.
  if (row.debt_id) return 'debt';
  if (row.reference?.startsWith('ABO-')) return 'subscription';
  if (row.reference?.startsWith('LOYER-')) return 'rent';
  if (row.invoice_id) return 'invoice';
  return 'other';
}

export function filterReminderPayments(rows: ReminderPayment[], category: PaymentCategory) {
  return category === 'all' ? rows : rows.filter(row => reminderPaymentCategory(row) === category);
}

export function reminderPaymentTotals(rows: ReminderPayment[]) {
  const totals: Record<string, number> = {};
  for (const row of rows) totals[row.currency] = Math.round(((totals[row.currency] || 0) + Number(row.amount)) * 100) / 100;
  return Object.entries(totals);
}