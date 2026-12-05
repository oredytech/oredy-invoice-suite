import { describe, expect, it } from 'vitest';
import { createFreeElement, freePageCapacity, moveFreeElement, paginateFreeItems, resizeFreeElement, resolveFreeField } from '@/lib/freeTemplate';
import type { InvoiceItem } from '@/types/invoice';

describe('free template canvas', () => {
  it('keeps moved elements reachable inside the page', () => {
    const element = createFreeElement('text', 1, { x: 20, y: 20, width: 30, height: 10 });
    expect(moveFreeElement(element, -100, 200)).toMatchObject({ x: -28, y: 98 });
  });

  it('resizes without collapsing an element', () => {
    const element = createFreeElement('shape', 1);
    expect(resizeFreeElement(element, -5, 0)).toMatchObject({ width: 2, height: 2 });
  });

  it('calculates total, advance and balance from the actual invoice', () => {
    const invoice = { currency: 'USD' as const, advanceAmount: 40, paymentStatus: 'partial' as const, items: [
      { id: '1', designation: 'A', priceHT: 100, quantity: 2, sortOrder: 0 },
    ] };
    expect(resolveFreeField('total', invoice, {}, null, 'en')).toBe('Total : 200 USD');
    expect(resolveFreeField('advance', invoice, {}, null, 'en')).toBe('Advance paid : 40 USD');
    expect(resolveFreeField('balance', invoice, {}, null, 'en')).toBe('Balance due : 160 USD');
  });

  it('paginates dynamic item rows according to their canvas box', () => {
    const table = createFreeElement('items', 1, { height: 12, fontSize: 10 });
    const items: InvoiceItem[] = Array.from({ length: 12 }, (_, index) => ({ id: `${index}`, designation: `Item ${index}`, priceHT: 1, quantity: 1, sortOrder: index }));
    const pages = paginateFreeItems([table], items, 'A4');
    expect(pages.length).toBeGreaterThan(1);
    expect(pages.flat()).toHaveLength(12);
    expect(pages.every((page) => page.length <= freePageCapacity(table, 'A4'))).toBe(true);
  });
});
