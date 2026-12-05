export interface DebtHistoryRow {
  id: string;
  debt_id: string;
  user_id: string;
  action: string;
  changes: Record<string, { from: unknown; to: unknown }>;
  created_at: string;
}

export const debtHistoryKey = (userId: string, debtId: string) => `debt-history:${userId}:${debtId}`;

export function mergeDebtHistory(remote: DebtHistoryRow[], local: DebtHistoryRow[]) {
  return [...new Map([...local, ...remote].map(row => [row.id, row])).values()]
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}

export function amountAdditionChanges(before: { totalAmount: number; remainingAmount: number; currency: string }, after: { totalAmount: number; remainingAmount: number }, description?: string) {
  return {
    totalAmount: { from: before.totalAmount, to: after.totalAmount },
    remainingAmount: { from: before.remainingAmount, to: after.remainingAmount },
    addedAmount: { from: null, to: Math.round((after.totalAmount - before.totalAmount) * 100) / 100 },
    additionCurrency: { from: null, to: before.currency },
    ...(description?.trim() ? { description: { from: null, to: description.trim() } } : {}),
  };
}
