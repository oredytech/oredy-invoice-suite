import { describe, expect, it } from 'vitest';
import { buildStockSale, nextStockSaleNumber, RECEIPT_WIDTH_MM } from '@/lib/stockSale';
import { productSales } from '@/lib/productSales';
import type { Product } from '@/hooks/useProducts';
import type { Invoice } from '@/types/invoice';

const product: Product = { id: 'p1', userId: 'u1', name: 'Cahier', price: 10,
  currency: 'USD', quantityInStock: 5, minStockAlert: 1, unit: 'pièce', isActive: true,
  costPrice: 4, createdAt: '', updatedAt: '' };
const convert = (n: number) => n;
const line = { productId: 'p1', quantity: 3, unitPrice: 10 };
const invoice = (sale: ReturnType<typeof buildStockSale>): Invoice => ({ ...sale, id: 'i1', userId: 'u1',
  documentType: 'facture', invoiceNumber: 'FAC-000001', clientName: 'Client comptoir',
  paymentStatus: 'paid', currency: 'USD', date: '2026-11-28', paymentMethod: 'Espèces',
  note: '', advanceAmount: 0, createdAt: '', updatedAt: '' });

describe('Vente comptoir et reçu', () => {
  it('uses exactly 58 mm paper', () => { expect(RECEIPT_WIDTH_MM).toBe(58); });
  it('sells 3 at 10 with a total of 30 and preserves product and cost snapshots', () => {
    const sale = buildStockSale([line], [product], 'USD', convert);
    expect(sale.total).toBe(30);
    expect(sale.items[0]).toMatchObject({ productId: 'p1', quantity: 3, priceHT: 10, unitCost: 4 });
    const [report] = productSales([invoice(sale)], convert);
    expect(report.collected).toBe(30);
    expect(report.cost).toBe(12);
  });
  it('rejects a sale larger than stock, including repeated lines', () => {
    expect(() => buildStockSale([line, line], [product], 'USD', convert)).toThrow('Stock insuffisant');
  });
  it('rejects zero and fractional quantities', () => {
    for (const quantity of [0, 1.5]) expect(() => buildStockSale([{ ...line, quantity }], [product], 'USD', convert)).toThrow('entier positif');
  });
  it('does not invent a zero purchase cost when unknown', () => {
    const sale = buildStockSale([line], [{ ...product, costPrice: null }], 'USD', convert);
    expect(sale.items[0].unitCost).toBeNull();
  });
  it('converts purchase cost to sale currency before reporting', () => {
    const sale = buildStockSale([line], [product], 'CDF', n => n * 2800);
    expect(sale.items[0].unitCost).toBe(11200);
  });
  it('rounds unit prices to cents consistently with the printed lines', () => {
    expect(buildStockSale([{ ...line, unitPrice: 0.105 }], [product], 'USD', convert).total).toBe(0.33);
  });
  it('rejects negative or non-finite prices', () => {
    for (const unitPrice of [-1, NaN, Infinity]) expect(() => buildStockSale([{ ...line, unitPrice }], [product], 'USD', convert)).toThrow('prix');
  });
  it('avoids reusing an existing invoice number', () => {
    expect(nextStockSaleNumber([invoice(buildStockSale([line], [product], 'USD', convert))])).toBe('FAC-000002');
  });
});