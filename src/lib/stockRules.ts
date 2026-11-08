export type StockStatus = 'out' | 'low' | 'ok';

export function stockStatus(p: { quantityInStock: number; minStockAlert: number }): StockStatus {
  if (p.quantityInStock <= 0) return 'out';
  if (p.quantityInStock <= p.minStockAlert) return 'low';
  return 'ok';
}

/** Margin on the selling price, in %. Null when the purchase cost is unknown. */
export function marginPercent(price: number, cost?: number | null): number | null {
  if (cost === null || cost === undefined || !(price > 0)) return null;
  return Math.round(((price - cost) / price) * 1000) / 10;
}

/** Movement needed so the stock matches a physical count. */
export function inventoryMovement(current: number, counted: number) {
  const diff = counted - current;
  return { change: diff, quantity: Math.abs(diff), movementType: diff >= 0 ? 'entry' as const : 'exit' as const };
}

/** Quantity to reorder to get back above the alert threshold (double the threshold). */
export function suggestedReorder(p: { quantityInStock: number; minStockAlert: number }) {
  if (stockStatus(p) === 'ok') return 0;
  return Math.max(p.minStockAlert * 2 - p.quantityInStock, 1);
}

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function productsToCsv(products: { name: string; sku?: string; category?: string; supplier?: string | null; quantityInStock: number; unit: string; minStockAlert: number; price: number; costPrice?: number | null; currency: string }[]) {
  const head = ['Nom', 'Référence', 'Catégorie', 'Fournisseur', 'Quantité', 'Unité', 'Seuil alerte', 'Prix de vente', "Prix d'achat", 'Devise'];
  const rows = products.map(p => [p.name, p.sku, p.category, p.supplier, p.quantityInStock, p.unit, p.minStockAlert, p.price, p.costPrice ?? '', p.currency]);
  return [head, ...rows].map(r => r.map(csvCell).join(';')).join('\n');
}
