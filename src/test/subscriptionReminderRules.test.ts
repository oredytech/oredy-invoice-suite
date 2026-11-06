import { describe, it, expect } from 'vitest';
import { reminderMilestone, serviceTitle } from '../../supabase/functions/_shared/subscriptionReminderRules';
describe('Rappels de renouvellement', () => {
  it('un mois calendaire avant le 17 octobre', () => expect(reminderMilestone('2026-10-17', '2026-09-17')).toBe('month'));
  it('15 jours avant', () => expect(reminderMilestone('2026-10-17', '2026-10-02')).toBe('days-15'));
  it('7 jours avant', () => expect(reminderMilestone('2026-10-17', '2026-10-10')).toBe('days-7'));
  it('3 jours avant', () => expect(reminderMilestone('2026-10-17', '2026-10-14')).toBe('days-3'));
  it('1 jour avant', () => expect(reminderMilestone('2026-10-17', '2026-10-16')).toBe('days-1'));
  it('pas de rappel hors calendrier', () => expect(reminderMilestone('2026-10-17', '2026-10-09')).toBeNull());
  it('fin de mois sans dépassement', () => expect(reminderMilestone('2027-03-31', '2027-02-28')).toBe('month'));
  it('désignation précise du service', () => expect(serviceTitle('Hébergement web', 'mishapivoice.tv')).toBe('Hébergement web de mishapivoice.tv'));
});