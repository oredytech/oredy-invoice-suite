import { describe, expect, it } from 'vitest';
import { cashRenewal, whatsappReminderUrl } from '@/lib/subscriptionPayments';
import type { Subscription } from '@/hooks/useSubscriptions';

const sub: Subscription = {
  id: 'sub', userId: 'user', clientName: 'Client', serviceName: 'Internet',
  frequency: 'monthly', amount: 100, currency: 'USD', providerName: '', providerCost: 0,
  providerCostFrequency: 'period', isOwnService: true, startDate: '2026-09-10',
  nextDueDate: '2026-10-10', isActive: true, autoRenew: true, generatedCount: 0,
  createdAt: '', updatedAt: '',
};
describe('subscription cash payments', () => {
  it('records cash payment and advances exactly one monthly period', () => {
    expect(cashRenewal(sub, '2026-11-05T17:27:00Z')).toEqual({
      nextDueDate: '2026-11-10', generatedCount: 1,
      lastGeneratedAt: '2026-11-05T17:27:00Z', paymentMethod: 'Espèces',
    });
  });
  it('clamps a month-end renewal to the last valid date', () => {
    expect(cashRenewal({ ...sub, nextDueDate: '2027-01-31' }, '').nextDueDate).toBe('2027-02-28');
  });
  it('includes the payment link in the WhatsApp message', () => {
    const url = new URL(whatsappReminderUrl('+243 851 006 476', 'Rappel : https://facelect.com/pay/token'));
    expect(url.pathname).toBe('/243851006476');
    expect(url.searchParams.get('text')).toBe('Rappel : https://facelect.com/pay/token');
  });
});