export interface CreditItem {
  kind: 'product' | 'service';
  id: string;
  quantity: number;
  unitPrice: number;
}

export function creditSaleTotals(item: CreditItem, stock?: number) {
  if (!Number.isSafeInteger(item.quantity) || item.quantity <= 0) throw new Error('La quantité doit être un entier positif');
  if (!Number.isFinite(item.unitPrice) || item.unitPrice <= 0) throw new Error('Le prix doit être positif');
  if (item.kind === 'product' && (stock === undefined || stock < item.quantity)) throw new Error('Stock insuffisant');
  const total = Math.round(item.quantity * item.unitPrice * 100) / 100;
  if (!Number.isFinite(total)) throw new Error('Montant invalide');
  return { total, newStock: item.kind === 'product' && stock !== undefined ? stock - item.quantity : undefined };
}