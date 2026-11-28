import { describe, it, expect } from 'vitest';
import { validateProductImage, PRODUCT_IMAGE_MAX_BYTES } from '@/lib/productImage';
import { productSales, validateSaleQuantities } from '@/lib/productSales';
import type { Invoice } from '@/types/invoice';
const invoice = { id: 'i', documentType: 'facture', paymentStatus: 'partial', total: 30, advanceAmount: 10, currency: 'USD', items: [{ productId: 'p', designation: 'Produit', priceHT: 10, quantity: 3, unitCost: 4 }] } as Invoice;
describe('stock sales', () => {
  it('calculates 3 sold products, 30 billed, 10 collected and 12 cost', () => {
    const [sale] = productSales([invoice], n => n);
    expect([sale.quantity, sale.revenue, sale.collected, sale.cost]).toEqual([3, 30, 10, 12]);
  });
  it('converts each currency before reporting', () => {
    expect(productSales([{ ...invoice, currency: 'CDF' }], n => n / 3000)[0].normalizedRevenue).toBe(0.01);
  });
  it('does not count quotes or cancelled invoices', () => {
    expect(productSales([{ ...invoice, documentType: 'proforma' }, { ...invoice, paymentStatus: 'cancelled' }], n => n)).toEqual([]);
  });
  it('never invents unknown purchase costs', () => {
    expect(productSales([{ ...invoice, items: invoice.items.map(i => ({ ...i, unitCost: null })) }], n => n)[0].cost).toBeNull();
  });
  it('sums repeated products before checking stock', () => {
    expect(validateSaleQuantities([{ productId: 'p', quantity: 2 }, { productId: 'p', quantity: 2 }], [{ id: 'p', name: 'Produit', quantityInStock: 3 }])).toContain('Stock insuffisant');
  });
  it('accepts the available stock and rejects fractional quantities', () => {
    const products = [{ id: 'p', name: 'Produit', quantityInStock: 3 }];
    expect(validateSaleQuantities([{ productId: 'p', quantity: 3 }], products)).toBeNull();
    expect(validateSaleQuantities([{ productId: 'p', quantity: 0.5 }], products)).not.toBeNull();
  });
});
describe('product photo', () => {
  it('accepts images up to exactly one megabyte', () => {
    expect(PRODUCT_IMAGE_MAX_BYTES).toBe(1_000_000);
    expect(validateProductImage({ type: 'image/jpeg', size: 1_000_000 })).toBeNull();
    expect(validateProductImage({ type: 'image/jpeg', size: 1_000_001 })).not.toBeNull();
  });
  it('rejects files other than supported raster images', () => {
    expect(validateProductImage({ type: 'application/pdf', size: 100 })).not.toBeNull();
    expect(validateProductImage({ type: 'image/svg+xml', size: 100 })).not.toBeNull();
  });
});
