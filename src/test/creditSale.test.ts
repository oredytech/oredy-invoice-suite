import { describe, expect, it } from 'vitest';
import { creditSaleTotals } from '@/lib/creditSale';

describe('Produits et services à crédit', () => {
  it('une vente de 3 produits à 10 soustrait 3 du stock de 8 et crée un crédit de 30', () => {
    expect(creditSaleTotals({ kind: 'product', id: 'p', quantity: 3, unitPrice: 10 }, 8)).toEqual({ total: 30, newStock: 5 });
  });
  it('un service à crédit ne soustrait aucun stock', () => {
    expect(creditSaleTotals({ kind: 'service', id: 's', quantity: 2, unitPrice: 15 })).toEqual({ total: 30, newStock: undefined });
  });
  it('refuse de vendre plus de produits que le stock disponible', () => {
    expect(() => creditSaleTotals({ kind: 'product', id: 'p', quantity: 9, unitPrice: 10 }, 8)).toThrow('Stock insuffisant');
  });
  it('refuse une quantité négative, nulle ou fractionnaire', () => {
    for (const quantity of [-1, 0, 1.5]) expect(() => creditSaleTotals({ kind: 'product', id: 'p', quantity, unitPrice: 10 }, 8)).toThrow();
  });
  it('arrondit le total à deux décimales', () => {
    expect(creditSaleTotals({ kind: 'product', id: 'p', quantity: 3, unitPrice: 0.1 }, 8).total).toBe(0.3);
  });
});