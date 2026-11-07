import { describe, it, expect } from 'vitest';
import { paidRentalPeriods, rentalRecipientMatches } from '@/lib/tenantRentals';
describe('Loyer autonome du locataire', () => {
  const rental = { rent_amount: 100, currency: 'USD', payments: [] };
  const transfer = { status: 'completed', rent_period: '2026-11', payout_amount: 100, payout_currency: 'USD' };
  it('le numéro du bailleur peut être renseigné sans compte', () => expect(rentalRecipientMatches('+243 996886079', '243996886079')).toBe(true));
  it('refuse un autre destinataire', () => expect(rentalRecipientMatches('243996886079', '243996886080')).toBe(false));
  it('ne compte que les fonds reçus par le bailleur', () => expect(paidRentalPeriods(rental, [transfer])).toEqual(['2026-11']));
  it('ne compte pas le prélèvement encore en cours', () => expect(paidRentalPeriods(rental, [{ ...transfer, status: 'sending' }])).toEqual([]));
  it('ne compte pas un transfert échoué', () => expect(paidRentalPeriods(rental, [{ ...transfer, status: 'failed' }])).toEqual([]));
  it('ne compte pas un remboursement', () => expect(paidRentalPeriods(rental, [{ ...transfer, status: 'refunded' }])).toEqual([]));
  it('ne confond pas les devises', () => expect(paidRentalPeriods(rental, [{ ...transfer, payout_currency: 'CDF' }])).toEqual([]));
  it('ne compte pas un montant partiel comme un mois entier', () => expect(paidRentalPeriods(rental, [{ ...transfer, payout_amount: 50 }])).toEqual([]));
  it('enregistre un règlement cash déclaré', () => expect(paidRentalPeriods({ ...rental, payments: [{ id: 'cash', period: '2026-11', amount: 100, currency: 'USD', paid_at: '2026-11-07', method: 'Espèces' }] }, [])).toEqual(['2026-11']));
});
