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

export interface CreditAddition {
  operationId: string;
  description?: string;
  item: CreditItem;
  name: string;
}

export function creditDebtAddition(debt: { totalAmount: number; paidAmount: number; dueDate: string; productService?: string }, item: CreditItem, name: string, stock?: number) {
  const { total, newStock } = creditSaleTotals(item, stock);
  const totalAmount = Math.round((debt.totalAmount + total) * 100) / 100;
  const remainingAmount = Math.max(0, Math.round((totalAmount - debt.paidAmount) * 100) / 100);
  const status: 'paid' | 'partial' | 'overdue' | 'pending' = remainingAmount <= 0 ? 'paid' : debt.paidAmount > 0 ? 'partial' : debt.dueDate < new Date().toISOString().slice(0, 10) ? 'overdue' : 'pending';
  return { totalAmount, remainingAmount, status, productService: [debt.productService, `${name} × ${item.quantity}`].filter(Boolean).join('\n'), newStock };
}