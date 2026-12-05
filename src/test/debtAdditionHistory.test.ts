import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { amountAdditionChanges, mergeDebtHistory } from '@/lib/debtHistory';
import { addCreditAmountOffline, getDebtHistoryOffline, getDebtsOffline, getProductsOffline, getSyncQueue, saveDebtOffline, saveDebtWithHistoryOffline, saveProductOffline } from '@/lib/offlineDatabase';
import type { Debt } from '@/hooks/useDebts';
import { syncOfflineQueueItem } from '@/lib/cloudSync';
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn(), rpc: vi.fn() } }));
import { supabase } from '@/integrations/supabase/client';
const debt: Debt = { id: 'history-debt', userId: 'history-user', clientName: 'Exemple', totalAmount: 10, paidAmount: 4, remainingAmount: 6, currency: 'USD', dueDate: '2099-01-01', status: 'partial', notificationSent: false, createdAt: '2026-12-05T21:00:00Z', updatedAt: '2026-12-05T21:00:00Z' };

describe('historique des ajouts de montant', () => {
  it('conserve le montant ajouté et la description facultative', () => {
    expect(amountAdditionChanges(debt, { totalAmount: 13, remainingAmount: 9 }, '  Achat complémentaire  ')).toMatchObject({ addedAmount: { from: null, to: 3 }, description: { from: null, to: 'Achat complémentaire' }, additionCurrency: { from: null, to: 'USD' } });
  });
  it('accepte un ajout sans description', () => {
    expect(amountAdditionChanges(debt, { totalAmount: 13, remainingAmount: 9 })).not.toHaveProperty('description');
  });
  it.each(['receivable', 'payable'] as const)('enregistre immédiatement un ajout manuel et son historique pour %s', async direction => {
    const updated = { ...debt, id: direction, direction, totalAmount: 13, remainingAmount: 9 };
    const history = { id: `manual-${direction}`, debt_id: updated.id, user_id: debt.userId, action: 'updated', created_at: debt.updatedAt, changes: amountAdditionChanges(debt, updated, 'Complément') };
    await saveDebtWithHistoryOffline(updated, history);
    expect((await getDebtHistoryOffline(debt.userId, updated.id))[0]).toEqual(history);
    expect((await getDebtsOffline(debt.userId)).find(d => d.id === direction)).toMatchObject({ totalAmount: 13, paidAmount: 4, remainingAmount: 9 });
    expect((await getSyncQueue()).find(q => q.id === history.id)?.data.historyEntry).toEqual(history);
  });
  it('enregistre le produit et son historique sans double sortie de stock au rejeu local', async () => {
    await saveDebtOffline(debt);
    await saveProductOffline({ id: 'history-product', userId: debt.userId, isActive: true, quantityInStock: 8 });
    const addition = { operationId: 'catalog-operation', item: { id: 'history-product', kind: 'product' as const, quantity: 3, unitPrice: 2 }, name: 'Cahier', description: 'Livraison du jour' };
    await addCreditAmountOffline(debt, addition);
    await addCreditAmountOffline(debt, addition);
    expect((await getDebtHistoryOffline(debt.userId, debt.id))).toHaveLength(1);
    expect((await getDebtHistoryOffline(debt.userId, debt.id))[0].changes).toMatchObject({ addedAmount: { to: 6 }, description: { to: 'Livraison du jour' } });
    expect((await getDebtsOffline(debt.userId)).find(d => d.id === debt.id)).toMatchObject({ totalAmount: 16, paidAmount: 4, remainingAmount: 12 });
    expect((await getProductsOffline(debt.userId))[0].quantityInStock).toBe(5);
  });
  it('fusionne le même ajout distant/local sans doublon', () => {
    const row = { id: 'same', debt_id: debt.id, user_id: debt.userId, action: 'updated', changes: {}, created_at: debt.createdAt };
    expect(mergeDebtHistory([row], [row])).toHaveLength(1);
  });
  it('retient les totaux confirmés par le serveur lorsque le même ajout existe localement', () => {
    const local = { id: 'confirmed', debt_id: debt.id, user_id: debt.userId, action: 'updated', changes: amountAdditionChanges(debt, { totalAmount: 13, remainingAmount: 9 }), created_at: debt.createdAt };
    const remote = { ...local, changes: { ...local.changes, totalAmount: { from: 12, to: 15 } } };
    expect(mergeDebtHistory([remote], [local])[0].changes.totalAmount).toEqual({ from: 12, to: 15 });
  });
  it('synchronise un historique manuel avec un identifiant stable et une date conservée', async () => {
    const upsert = vi.fn(() => ({ abortSignal: vi.fn().mockResolvedValue({ error: null }) }));
    vi.mocked(supabase.from).mockReturnValue({ upsert } as never);
    const historyEntry = { id: 'manual-sync', action: 'updated', changes: amountAdditionChanges(debt, { totalAmount: 13, remainingAmount: 9 }, 'Complément'), created_at: debt.createdAt };
    await syncOfflineQueueItem({ id: 'manual-sync', type: 'debt', action: 'update', timestamp: 1, retryCount: 0, data: { ...debt, historyEntry } }, debt.userId);
    expect(upsert).toHaveBeenLastCalledWith({ ...historyEntry, debt_id: debt.id, user_id: debt.userId }, { onConflict: 'id', ignoreDuplicates: true });
  });
  it('transmet la description du produit dans la même opération atomique', async () => {
    vi.mocked(supabase.rpc).mockReturnValue({ abortSignal: vi.fn().mockResolvedValue({ error: null }) } as never);
    const item = { kind: 'service', id: 'service-id', quantity: 1, unitPrice: 3 };
    await syncOfflineQueueItem({ id: 'catalog-sync', type: 'debt', action: 'update', timestamp: 1, retryCount: 0, data: { ...debt, creditAddition: { operationId: 'catalog-sync', item, description: '  Assistance  ' } } }, debt.userId);
    expect(supabase.rpc).toHaveBeenLastCalledWith('add_debt_catalog_amount', { p_debt_id: debt.id, p_operation_id: 'catalog-sync', p_item: { ...item, description: 'Assistance' } });
  });
});
