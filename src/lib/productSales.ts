import type { Invoice } from '@/types/invoice';
import { isRealInvoice, collectedAmount } from './moneyTotals';
const round = (n: number) => Math.round(n * 100) / 100;
export function productSales(invoices: Invoice[], value: (amount: number, currency: string) => number) {
  return invoices.filter(isRealInvoice).flatMap(invoice => {
    const paidRatio = invoice.total > 0 ? collectedAmount(invoice) / invoice.total : 0;
    return invoice.items.filter(line => line.productId).map(line => ({
      invoiceId: invoice.id, number: invoice.invoiceNumber, client: invoice.clientName,
      date: invoice.date, productId: line.productId, mode: (line.saleMode === 'wholesale' ? 'wholesale' : 'retail') as 'retail' | 'wholesale', name: line.designation, quantity: line.quantity,
      currency: invoice.currency, status: invoice.paymentStatus,
      revenue: round(line.priceHT * line.quantity),
      collected: round(line.priceHT * line.quantity * paidRatio),
      cost: line.unitCost == null ? null : round(line.unitCost * line.quantity),
      normalizedRevenue: value(line.priceHT * line.quantity, invoice.currency),
      normalizedCollected: value(line.priceHT * line.quantity * paidRatio, invoice.currency),
      normalizedCost: line.unitCost == null ? null : value(line.unitCost * line.quantity, invoice.currency),
    }));
  });
}
export function validateSaleQuantities(lines: { productId?: string; quantity: number }[], products: { id: string; name: string; quantityInStock: number }[]) {
  const quantities = new Map<string, number>();
  for (const line of lines) {
    if (!line.productId) continue;
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) return 'La quantité vendue doit être un entier positif.';
    quantities.set(line.productId, (quantities.get(line.productId) || 0) + line.quantity);
  }
  for (const [id, quantity] of quantities) {
    const product = products.find(p => p.id === id);
    if (!product || quantity > product.quantityInStock) return `Stock insuffisant : ${product?.name || 'produit indisponible'}.`;
  }
  return null;
}

/** Per product and price tier: the same product sold wholesale and retail stays in two separate rows. */
export function salesByProductMode<T extends { productId?: string; name: string; mode: 'retail' | 'wholesale'; quantity: number; normalizedRevenue: number; normalizedCollected: number }>(sales: T[]) {
  const map = new Map<string, { productId?: string; name: string; mode: 'retail' | 'wholesale'; quantity: number; revenue: number; collected: number }>();
  for (const s of sales) {
    const key = `${s.productId}|${s.mode}`;
    const row = map.get(key) || { productId: s.productId, name: s.name, mode: s.mode, quantity: 0, revenue: 0, collected: 0 };
    row.quantity += s.quantity; row.revenue = round(row.revenue + s.normalizedRevenue); row.collected = round(row.collected + s.normalizedCollected);
    map.set(key, row);
  }
  return [...map.values()].sort((a, b) => b.revenue - a.revenue);
}
