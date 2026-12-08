import { addToSyncQueue, getSyncQueue } from '@/lib/offlineDatabase';
import { loadLocalFirst, watchLocalCache, networkSignal } from '@/lib/localFirst';
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';

export interface Expense {
  id: string;
  userId: string;
  invoiceId: string | null;
  expenseType: 'invoice' | 'personal' | 'business' | 'stock' | 'other';
  clientId?: string | null;
  description: string;
  category?: string | null;
  amount: number;
  currency: string;
  expenseDate: string;
  supplier?: string | null;
  paymentMethod?: string | null;
  receiptUrl?: string | null;
  notes?: string | null;
  recurringExpenseId?: string | null;
  period?: string | null;
  createdAt: string;
  updatedAt: string;
}

function mapExpense(row: any): Expense {
  return {
    id: row.id,
    userId: row.user_id,
    invoiceId: row.invoice_id,
    expenseType: (row.expense_type as Expense['expenseType']) || (row.invoice_id ? 'invoice' : 'other'),
    clientId: row.client_id,
    description: row.description,
    category: row.category,
    amount: Number(row.amount) || 0,
    currency: row.currency || 'USD',
    expenseDate: row.expense_date,
    supplier: row.supplier,
    paymentMethod: row.payment_method,
    receiptUrl: row.receipt_url,
    notes: row.notes,
    recurringExpenseId: row.recurring_expense_id || null,
    period: row.period || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function useExpenses() {
  const { user, isOnline } = useOfflineAuth();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);

  const cacheKey = user ? `facelect_expenses_${user.id}` : '';

  const loadCache = useCallback((): Expense[] => {
    if (!cacheKey) return [];
    try {
      const raw = localStorage.getItem(cacheKey);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  }, [cacheKey]);

  const saveCache = useCallback((items: Expense[]) => {
    if (!cacheKey) return;
    try { localStorage.setItem(cacheKey, JSON.stringify(items)); } catch {}
  }, [cacheKey]);

  const fetchExpenses = useCallback(async () => {
    if (!user) { setExpenses([]); setLoading(false); return; }
    await loadLocalFirst({
      key: `${user.id}:expenses`, readLocal: async () => loadCache(),
      publish: setExpenses, ready: () => setLoading(false),
      refresh: isOnline && !user.isOffline ? async () => {
        const { data, error } = await supabase.from('expenses').select('*')
          .eq('user_id', user.id).order('expense_date', { ascending: false }).abortSignal(networkSignal());
        if (error) throw error;
        const merged = new Map((data || []).map(row => { const expense = mapExpense(row); return [expense.id, expense] as const; }));
        // Read the queue after the response so edits made during a slow request win.
        const pending = (await getSyncQueue()).filter(q => q.type === 'expense' && q.data.userId === user.id);
        for (const q of pending) {
          if (q.action === 'delete') merged.delete(q.data.id);
          else merged.set(q.data.id, q.data);
        }
        // Preserve legacy local-only expenses from before the durable queue existed.
        for (const local of loadCache()) if (!merged.has(local.id) && !pending.some(q => q.data.id === local.id)) merged.set(local.id, local);
        saveCache([...merged.values()]);
      } : undefined,
    });
  }, [user?.id, user?.isOffline, isOnline, loadCache, saveCache]);

  useEffect(() => {
    void fetchExpenses();
    if (!user) return;
    return watchLocalCache(`${user.id}:expenses`, async () => loadCache(), setExpenses);
  }, [fetchExpenses]);

  const createExpense = async (data: Partial<Expense>): Promise<string | null> => {
    if (!user) return null;
    const type = data.expenseType || (data.invoiceId ? 'invoice' : 'other');
    if (type === 'invoice' && !data.invoiceId) {
      toast.error('La facture est obligatoire pour ce type de dépense');
      return null;
    }
    const localId = crypto.randomUUID();
    const now = new Date().toISOString();
    const optimistic: Expense = {
      id: localId,
      userId: user.id,
      invoiceId: type === 'invoice' ? (data.invoiceId || null) : null,
      expenseType: type,
      clientId: data.clientId || null,
      description: data.description || '',
      category: data.category || null,
      amount: data.amount || 0,
      currency: data.currency || 'USD',
      expenseDate: data.expenseDate || now.slice(0, 10),
      supplier: data.supplier || null,
      paymentMethod: data.paymentMethod || null,
      receiptUrl: data.receiptUrl || null,
      notes: data.notes || null,
      recurringExpenseId: data.recurringExpenseId || null,
      period: data.period || null,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await addToSyncQueue('expense', 'create', optimistic);
      const next = [optimistic, ...loadCache()];
      localStorage.setItem(cacheKey, JSON.stringify(next));
      setExpenses(next);
      toast.success('Dépense enregistrée');
      return localId;
    } catch {
      toast.error("Impossible d’enregistrer la dépense sur cet appareil");
      return null;
    }
  };

  const updateExpense = async (id: string, data: Partial<Expense>) => {
    if (!user) return;
    const current = loadCache();
    const existing = current.find(e => e.id === id);
    if (!existing) return;
    const updated = { ...existing, ...data, id, userId: user.id, updatedAt: new Date().toISOString() };
    try {
      await addToSyncQueue('expense', 'update', updated);
      const next = current.map(e => e.id === id ? updated : e);
      localStorage.setItem(cacheKey, JSON.stringify(next));
      setExpenses(next);
      toast.success('Dépense mise à jour');
    } catch { toast.error("Impossible d’enregistrer sur cet appareil"); }
  };

  const deleteExpense = async (id: string) => {
    if (!user) return;
    try {
      await addToSyncQueue('expense', 'delete', { id, userId: user.id });
      const next = loadCache().filter(e => e.id !== id);
      localStorage.setItem(cacheKey, JSON.stringify(next));
      setExpenses(next);
      toast.success('Dépense supprimée');
    } catch { toast.error("Impossible d’enregistrer sur cet appareil"); }
  };

  return { expenses, loading, createExpense, updateExpense, deleteExpense, refetch: fetchExpenses };
}