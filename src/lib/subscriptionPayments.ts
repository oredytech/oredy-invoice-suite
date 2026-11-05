import { addMonths, addWeeks, addYears, format, parseISO } from 'date-fns';
import type { Subscription } from '@/hooks/useSubscriptions';

// Pay the displayed period, preserving arrears instead of skipping to today.
export function cashRenewal(sub: Subscription, paidAt: string): Partial<Subscription> {
  const due = parseISO(sub.nextDueDate);
  const next = sub.frequency === 'weekly' ? addWeeks(due, 1)
    : sub.frequency === 'yearly' ? addYears(due, 1)
    : addMonths(due, sub.frequency === 'quarterly' ? 3 : 1);
  if (Number.isNaN(next.getTime()) || sub.amount <= 0) throw new Error('Abonnement invalide');
  return {
    nextDueDate: format(next, 'yyyy-MM-dd'),
    generatedCount: sub.generatedCount + 1,
    lastGeneratedAt: paidAt,
    paymentMethod: 'Espèces',
  };
}

export function whatsappReminderUrl(phone: string | undefined, message: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}