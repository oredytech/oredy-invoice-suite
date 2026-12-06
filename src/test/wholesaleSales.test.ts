import { describe, it, expect } from 'vitest';
import { tierPrice } from '@/lib/stockSale';
import { productSales, salesByProductMode } from '@/lib/productSales';

const base: any = { id: 'i1', invoiceNumber: 'FAC-1', clientName: 'C', date: '2026-12-01', currency: 'USD', documentType: 'facture', paymentStatus: 'paid', total: 70, advanceAmount: 0 };
describe('vente en gros et au détail', () => {
  it('utilise le prix en gros seulement quand il est défini', () => {
    expect(tierPrice({ price: 10, wholesalePrice: 8 }, 'wholesale')).toBe(8);
    expect(tierPrice({ price: 10, wholesalePrice: 8 }, 'retail')).toBe(10);
    expect(tierPrice({ price: 10, wholesalePrice: null }, 'wholesale')).toBe(10);
  });
  it('sépare le même produit vendu en gros et au détail', () => {
    const inv = { ...base, items: [
      { id: 'a', productId: 'p', designation: 'Savon', priceHT: 10, quantity: 3, sortOrder: 0, saleMode: 'retail' },
      { id: 'b', productId: 'p', designation: 'Savon', priceHT: 8, quantity: 5, sortOrder: 1, saleMode: 'wholesale' },
    ] };
    const rows = salesByProductMode(productSales([inv], n => n));
    expect(rows).toHaveLength(2);
    expect(rows.find(r => r.mode === 'wholesale')).toMatchObject({ quantity: 5, revenue: 40 });
    expect(rows.find(r => r.mode === 'retail')).toMatchObject({ quantity: 3, revenue: 30 });
  });
  it('compte les anciennes ventes sans type comme détail', () => {
    const inv = { ...base, total: 10, items: [{ id: 'a', productId: 'p', designation: 'X', priceHT: 10, quantity: 1, sortOrder: 0 }] };
    expect(productSales([inv], n => n)[0].mode).toBe('retail');
  });
});
