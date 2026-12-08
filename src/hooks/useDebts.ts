import { loadLocalFirst, watchLocalCache, networkSignal } from '@/lib/localFirst';
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';
import {
  saveDebtOffline,
  saveDebtWithHistoryOffline,
  saveCreditDebtOffline,
  addCreditAmountOffline,
  getDebtsOffline,
  deleteDebtOffline,
  bulkSaveDebts,
  addToSyncQueue,
  getSyncQueue,
} from '@/lib/offlineDatabase';
import { amountAdditionChanges } from '@/lib/debtHistory';
import type { CreditItem, CreditAddition } from '@/lib/creditSale';

export interface Debt {
  id: string;
  userId: string;
  clientId?: string;
  clientName: string;
  invoiceId?: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  currency: string;
  dueDate: string;
  status: 'pending' | 'partial' | 'paid' | 'overdue';
  notes?: string;
  notificationSent: boolean;
  clientWhatsapp?: string;
  clientEmail?: string;
  productService?: string;
  creditItem?: CreditItem;
  direction?: 'receivable' | 'payable';
  creditorName?: string;
  createdAt: string;
  updatedAt: string;
}

function mapDebt(row: any): Debt {
  return {
    id: row.id,
    userId: row.user_id || row.userId,
    clientId: row.client_id || row.clientId,
    clientName: row.client_name || row.clientName,
    invoiceId: row.invoice_id || row.invoiceId,
    totalAmount: Number(row.total_amount ?? row.totalAmount ?? 0),
    paidAmount: Number(row.paid_amount ?? row.paidAmount ?? 0),
    remainingAmount: Number(row.remaining_amount ?? row.remainingAmount ?? 0),
    currency: row.currency || 'USD',
    dueDate: row.due_date || row.dueDate,
    status: row.status,
    notes: row.notes,
    notificationSent: row.notification_sent ?? row.notificationSent ?? false,
    clientWhatsapp: row.client_whatsapp || row.clientWhatsapp,
    clientEmail: row.client_email || row.clientEmail,
    productService: row.product_service || row.productService,
    creditItem: row.credit_item ?? row.creditItem ?? undefined,
    direction: (row.direction === 'payable' ? 'payable' : 'receivable'),
    creditorName: row.creditor_name || row.creditorName,
    createdAt: row.created_at || row.createdAt,
    updatedAt: row.updated_at || row.updatedAt,
  };
}

export const TRACKED_DEBT_FIELDS: (keyof Debt)[] = [
  'clientName', 'creditorName', 'totalAmount', 'paidAmount', 'remainingAmount', 'currency',
  'dueDate', 'status', 'notes', 'clientWhatsapp', 'clientEmail', 'productService',
];

/** Field-level diff { field: { from, to } } between a debt and a patch (only real changes). */
export function computeDebtChanges(before: Partial<Debt>, patch: Partial<Debt>) {
  const out: Record<string, { from: unknown; to: unknown }> = {};
  for (const k of TRACKED_DEBT_FIELDS) {
    if (!(k in patch)) continue;
    const a = before[k] ?? null, b = (patch[k] === '' ? null : patch[k]) ?? null;
    if (String(a ?? '') !== String(b ?? '')) out[k] = { from: a, to: b };
  }
  return out;
}

/** Recompute remaining/status when total or paid changes. */
export function recomputeDebt(total: number, paid: number, dueDate: string, today = new Date().toISOString().slice(0, 10)) {
  const remaining = Math.max(0, Math.round((total - paid) * 100) / 100);
  const status: Debt['status'] = remaining <= 0 ? 'paid' : paid > 0 ? 'partial' : dueDate < today ? 'overdue' : 'pending';
  return { remainingAmount: remaining, status };
}

export function increaseDebt(debt: Pick<Debt, 'totalAmount' | 'paidAmount' | 'dueDate'>, amount: number) {
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Le montant à ajouter doit être positif');
  const totalAmount = Math.round((debt.totalAmount + amount) * 100) / 100;
  return { totalAmount, ...recomputeDebt(totalAmount, debt.paidAmount, debt.dueDate) };
}

export function useDebts() {
  const { user, isOnline } = useOfflineAuth();
  const [debts, setDebts] = useState<Debt[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFromCloud = useCallback(async (): Promise<Debt[]> => {
    if (!user) return [];
    const { data, error } = await supabase
      .from('debts')
      .select('*')
      .eq('user_id', user.id)
      .is('deleted_at', null)
      .order('due_date', { ascending: true }).abortSignal(networkSignal());
    if (error) throw error;
    const mapped = (data || []).map(mapDebt);
    const pending = (await getSyncQueue()).filter(q => q.type === 'debt' && q.data.userId === user.id);
    const merged = new Map(mapped.map(d => [d.id, d]));
    for (const q of pending) {
      if (q.action === 'delete') merged.delete(q.data.id);
      else merged.set(q.data.id, mapDebt(q.data));
    }
    const result = [...merged.values()];
    await bulkSaveDebts(result);
    return result;
  }, [user?.id, user?.isOffline]);

  const fetchDebts = useCallback(async () => {
    if (!user?.id) { setDebts([]); setLoading(false); return; }
    try {
      await loadLocalFirst({
        key: `${user.id}:debts`,
        readLocal: async () => {
          const local = await getDebtsOffline(user.id);
          return await (local => local.map(mapDebt))(local);
        },
        publish: setDebts,
        ready: () => setLoading(false),
        refresh: isOnline && !user.isOffline ? fetchFromCloud : undefined,
      });
    } catch (error) { console.error('Local debts read failed:', error); }
  }, [user?.id, user?.isOffline, isOnline, fetchFromCloud]);

  useEffect(() => {
    void fetchDebts();
    if (!user) return;
    return watchLocalCache(`${user.id}:debts`, async () => (await getDebtsOffline(user.id)).map(mapDebt), setDebts);
  }, [fetchDebts]);

  const createDebt = async (data: Omit<Debt, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { createdAt?: string }) => {
    if (!user?.id) return null;

    const newDebt: Debt = {
      ...data,
      id: crypto.randomUUID(),
      userId: user.id,
      createdAt: data.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      if (newDebt.creditItem) {
        await saveCreditDebtOffline(newDebt);
        setDebts(prev => [...prev, newDebt]);
        toast.success('Vente à crédit enregistrée');
        return newDebt;
      }
      await saveDebtOffline(newDebt);
      setDebts(prev => [...prev, newDebt].sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()));

      await addToSyncQueue('debt', 'create', newDebt);

      toast.success('Dette enregistrée');
      return newDebt;
    } catch (e) {
      console.error('Error creating debt:', e);
      toast.error((e as { message?: string })?.message || 'Erreur lors de la création de la dette');
      return null;
    }
  };

  const updateDebt = async (id: string, data: Partial<Debt>, action: 'updated' | 'payment' = 'updated', additionDescription?: string, isAddition = false) => {
    const existing = debts.find(d => d.id === id);
    if (!existing) return false;

    const updated = { ...existing, ...data, updatedAt: new Date().toISOString() };
    const changes = { ...computeDebtChanges(existing, data), ...(isAddition ? amountAdditionChanges(existing, updated, additionDescription) : {}) };

    try {
      await saveDebtWithHistoryOffline(updated, { id: crypto.randomUUID(), debt_id: id, user_id: existing.userId, action, changes, created_at: updated.updatedAt });
      setDebts(prev => prev.map(d => d.id === id ? updated : d));

      toast.success('Dette mise à jour');
      return true;
    } catch (e) {
      console.error('Error updating debt:', e);
      toast.error('Erreur de mise à jour');
      return false;
    }
  };

  const addAmount = async (id: string, amount: number, addition?: CreditAddition, description?: string) => {
    const debt = debts.find(d => d.id === id);
    if (!debt || !Number.isFinite(amount) || amount <= 0) return false;
    if (addition) {
      if (!user || debt.direction === 'payable') return false;
      try {
        const updated = await addCreditAmountOffline(debt, { ...addition, description });
        setDebts(prev => prev.map(d => d.id === id ? updated : d));
        toast.success('Produit ou service ajouté à la dette');
        return true;
      } catch (error) {
        toast.error((error as { message?: string }).message || 'Impossible d’ajouter cette vente à crédit');
        return false;
      }
    }
    return updateDebt(id, increaseDebt(debt, amount), 'updated', description, true);
  };

  const recordPayment = async (id: string, amount: number) => {
    const debt = debts.find(d => d.id === id);
    if (!debt) return false;
    const newPaid = debt.paidAmount + amount;
    const newRemaining = Math.max(0, debt.totalAmount - newPaid);
    const newStatus = newRemaining <= 0 ? 'paid' : 'partial';
    return updateDebt(id, { paidAmount: newPaid, remainingAmount: newRemaining, status: newStatus }, 'payment');
  };

  const deleteDebt = async (id: string) => {
    try {
      await deleteDebtOffline(id);
      setDebts(prev => prev.filter(d => d.id !== id));

      await addToSyncQueue('debt', 'delete', { id, userId: user?.id });

      toast.success('Dette supprimée');
      return true;
    } catch (e) {
      console.error('Error deleting debt:', e);
      toast.error('Erreur de suppression');
      return false;
    }
  };

  const getOverdueDebts = () => {
    const today = new Date().toISOString().split('T')[0];
    return debts.filter(d => d.status !== 'paid' && d.dueDate < today);
  };

  const getPendingDebts = () => debts.filter(d => d.status === 'pending' || d.status === 'partial');
  const getTotalOwed = () => debts.filter(d => d.status !== 'paid').reduce((s, d) => s + d.remainingAmount, 0);

  return { debts, loading, createDebt, updateDebt, addAmount, deleteDebt, recordPayment, getOverdueDebts, getPendingDebts, getTotalOwed, refetch: fetchDebts };
}
