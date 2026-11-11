import { describe, it, expect } from 'vitest';
import { rankProducts, scanTotals } from '@/lib/productMatch';

const products = [
  { id: '1', name: 'Huile Végétale Rina 1L', sku: 'RIN-1L' },
  { id: '2', name: 'Savon Monganga', sku: null },
  { id: '3', name: 'Riz Tilda 5kg', sku: 'TIL5' },
];

describe('scan matching', () => {
  it('finds the product named on the label, ignoring accents and case', () => {
    const r = rankProducts({ product_name: 'HUILE VEGETALE', brand: 'Rina', variant: '1L' }, products);
    expect(r[0].product.id).toBe('1');
  });
  it('returns no match when the label names an unknown product', () => {
    expect(rankProducts({ product_name: 'Lait Nido', brand: 'Nestlé' }, products)).toHaveLength(0);
  });
});

describe('scan totals', () => {
  it('a sale lowers the stock and totals quantity × sale price', () => {
    const t = scanTotals({ mode: 'sale', quantity: 3, unitPrice: 2.5, currentStock: 10, costPrice: 1.5 });
    expect(t.total).toBe(7.5);
    expect(t.newStock).toBe(7);
    expect(t.margin).toBe(3);
    expect(t.insufficient).toBe(false);
  });
  it('a sale larger than the stock is flagged', () => {
    expect(scanTotals({ mode: 'sale', quantity: 4, unitPrice: 1, currentStock: 3 }).insufficient).toBe(true);
  });
  it('a purchase raises the stock and totals quantity × purchase price', () => {
    const t = scanTotals({ mode: 'purchase', quantity: 12, unitPrice: 0.8, currentStock: 2 });
    expect(t.total).toBe(9.6);
    expect(t.newStock).toBe(14);
    expect(t.margin).toBeNull();
  });
});
