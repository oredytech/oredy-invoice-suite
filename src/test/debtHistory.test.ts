import { describe, it, expect } from 'vitest';
import { computeDebtChanges, increaseDebt, recomputeDebt } from '@/hooks/useDebts';

describe('modification des dettes', () => {
  it("l'historique ne garde que les champs réellement modifiés", () => {
    const c = computeDebtChanges({ totalAmount: 100, notes: 'a', currency: 'USD' }, { totalAmount: 150, notes: 'a', currency: 'USD' });
    expect(c).toEqual({ totalAmount: { from: 100, to: 150 } });
  });
  it('changer le montant total recalcule le reste à payer', () => {
    expect(recomputeDebt(150, 50, '2099-01-01')).toEqual({ remainingAmount: 100, status: 'partial' });
  });
  it('payé en totalité devient « payée »', () => {
    expect(recomputeDebt(100, 100, '2000-01-01').status).toBe('paid');
  });
  it('rien payé et échéance passée devient « en retard »', () => {
    expect(recomputeDebt(100, 0, '2026-01-01', '2026-10-09').status).toBe('overdue');
  });
  it('ajouter 3 USD à une dette de 10 USD porte le total et le reste à 13 USD', () => {
    expect(increaseDebt({ totalAmount: 10, paidAmount: 0, dueDate: '2099-01-01' }, 3)).toEqual({
      totalAmount: 13, remainingAmount: 13, status: 'pending',
    });
  });
  it('ajouter 3 USD après un remboursement conserve les paiements et rouvre le solde', () => {
    expect(increaseDebt({ totalAmount: 10, paidAmount: 10, dueDate: '2099-01-01' }, 3)).toEqual({
      totalAmount: 13, remainingAmount: 3, status: 'partial',
    });
  });
});
