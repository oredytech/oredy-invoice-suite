import type { Product } from '@/hooks/useProducts';
import type { Currency, Invoice, InvoiceItem } from '@/types/invoice';
import { validateSaleQuantities } from './productSales';

export const RECEIPT_WIDTH_MM = 58;
export type SaleMode = 'retail' | 'wholesale';
export type StockSaleLine = { productId: string; quantity: number; unitPrice: number; mode?: SaleMode };
/** Catalogue unit price for a tier; wholesale falls back to retail when no wholesale price is set. */
export function tierPrice(product: { price: number; wholesalePrice?: number | null }, mode: SaleMode = 'retail') {
  return mode === 'wholesale' && product.wholesalePrice != null ? product.wholesalePrice : product.price;
}
const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function buildStockSale(
  lines: StockSaleLine[], products: Product[], currency: Currency,
  convert: (amount: number, from: Currency, to: Currency) => number,
): { items: InvoiceItem[]; total: number } {
  if (!lines.length) throw new Error('Ajoutez au moins un produit.');
  const error = validateSaleQuantities(lines, products);
  if (error) throw new Error(error);
  const items = lines.map((line, sortOrder) => {
    const product = products.find(p => p.id === line.productId);
    if (!product?.isActive) throw new Error('Ce produit n’est plus disponible.');
    if (!Number.isFinite(line.unitPrice) || line.unitPrice < 0) throw new Error('Le prix doit être un montant positif ou nul.');
    const unitCost = product.costPrice == null ? null : round(convert(product.costPrice, product.currency as Currency, currency));
    if (unitCost != null && !Number.isFinite(unitCost)) throw new Error('Conversion du prix d’achat indisponible.');
    return { id: crypto.randomUUID(), productId: product.id, designation: product.name,
      description: product.description || '', quantity: line.quantity, priceHT: round(line.unitPrice), unitCost, saleMode: (line.mode || 'retail') as SaleMode, sortOrder };
  });
  const total = round(items.reduce((sum, item) => sum + round(item.quantity * item.priceHT), 0));
  if (!Number.isFinite(total)) throw new Error('Montant de vente invalide.');
  return { items, total };
}

export function nextStockSaleNumber(invoices: Invoice[], prefix = 'FAC-', start = 1) {
  const used = new Set(invoices.map(i => i.invoiceNumber));
  let next = Math.max(1, start);
  while (used.has(`${prefix}${String(next).padStart(6, '0')}`)) next++;
  return `${prefix}${String(next).padStart(6, '0')}`;
}