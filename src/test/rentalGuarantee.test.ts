import { describe, expect, it } from 'vitest';
import { guaranteeSchedule, guaranteeCoversDate } from '../../supabase/functions/_shared/rentalGuarantee';
import { nextDueDate, overduePeriods } from '@/lib/rentals';
describe('Garantie de loyer bailleur et locataire', () => {
  const rental = { start_date: '2026-10-21', rent_paid_on: '2026-10-21', guarantee_months: 3, rent_amount: 100, currency: 'USD', due_day: 21 };
  it('21 octobre 2026 + 3 mois = 21 janvier 2027', () => expect(guaranteeSchedule(rental).dueDate).toBe('2027-01-21'));
  it('calcule le montant total pour 3 mois', () => expect(guaranteeSchedule(rental).total).toBe(300));
  it('permet de sélectionner 6 mois', () => expect(guaranteeSchedule({ ...rental, guarantee_months: 6 })).toEqual({ total: 600, dueDate: '2027-04-21', dueDay: 21 }));
  it('recalcule lors du changement du paiement', () => expect(guaranteeSchedule({ ...rental, rent_paid_on: '2026-11-21' }).dueDate).toBe('2027-02-21'));
  it('recalcule le total quand le loyer change', () => expect(guaranteeSchedule({ ...rental, rent_amount: 125 }).total).toBe(375));
  it('respecte le dernier jour de février', () => expect(guaranteeSchedule({ ...rental, rent_paid_on: '2026-11-30' }).dueDate).toBe('2027-02-28'));
  it('ne déclare pas un règlement à partir de la seule durée', () => expect(guaranteeSchedule({ ...rental, rent_paid_on: null }).dueDate).toBeNull());
  it('affiche la nouvelle échéance avant expiration', () => expect(nextDueDate(rental, [], new Date(2026, 10, 30))).toEqual(new Date(2027, 0, 21)));
  it('ne relance pas les mois couverts', () => expect(overduePeriods(rental, [], new Date(2026, 11, 30))).toEqual([]));
  it('reprend le retard après la garantie', () => expect(overduePeriods(rental, [], new Date(2027, 0, 22))).toEqual(['2027-01']));
  it('conserve les arriérés avant paiement', () => expect(overduePeriods({ ...rental, start_date: '2026-09-21' }, [], new Date(2026, 10, 30))).toEqual(['2026-09']));
  it('ne couvre plus le jour d’échéance', () => expect(guaranteeCoversDate(rental, '2027-01-21')).toBe(false));
});