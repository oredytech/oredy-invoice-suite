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
    if (!user) {
      setExpenses([]);
      setLoading(false);
      return;
    }
    // Always load from local cache first for offline-first UX
    const cached = loadCache();
    if (cached.length) setExpenses(cached);

    if (!isOnline || user.isOffline) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('expenses' as any)
        .select('*')
        .eq('user_id', user.id)
        .order('expense_date', { ascending: false });
      if (error) throw error;
      const mapped = ((data as any[]) || []).map(mapExpense);
      // Merge: keep local items not yet on cloud (pending sync)
      const cloudIds = new Set(mapped.map(m => m.id));
      const localOnly = cached.filter(c => !cloudIds.has(c.id));
      const merged = [...localOnly, ...mapped];
      setExpenses(merged);
      saveCache(merged);
    } catch (err) {
      console.error('Error fetching expenses:', err);
    } finally {
      setLoading(false);
    }
  }, [user, isOnline, loadCache, saveCache]);

  useEffect(() => { fetchExpenses(); }, [fetchExpenses]);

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
    // Save locally immediately for offline-first
    setExpenses(prev => {
      const next = [optimistic, ...prev];
      saveCache(next);
      return next;
    });
    if (!isOnline || user.isOffline) {
      toast.success('Dépense enregistrée (hors ligne)');
      return localId;
    }
    try {
      const { data: row, error } = await supabase
        .from('expenses' as any)
        .insert({
          id: localId,
          user_id: user.id,
          invoice_id: type === 'invoice' ? data.invoiceId : null,
          expense_type: type,
          client_id: data.clientId || null,
          description: data.description || '',
          category: data.category || null,
          amount: data.amount || 0,
          currency: data.currency || 'USD',
          expense_date: data.expenseDate || new Date().toISOString().slice(0, 10),
          supplier: data.supplier || null,
          payment_method: data.paymentMethod || null,
          receipt_url: data.receiptUrl || null,
          notes: data.notes || null,
          recurring_expense_id: data.recurringExpenseId || null,
          period: data.period || null,
        })
        .select()
        .single();
      if (error) throw error;
      const mapped = mapExpense(row);
      setExpenses(prev => {
        const next = prev.map(e => e.id === localId ? mapped : e);
        saveCache(next);
        return next;
      });
      toast.success('Dépense enregistrée');
      return mapped.id;
    } catch (err: any) {
      console.error('Error creating expense:', err);
      toast.success('Dépense enregistrée localement (sync en attente)');
      return localId;
    }
  };

  const updateExpense = async (id: string, data: Partial<Expense>) => {
    setExpenses(prev => {
      const next = prev.map(e => e.id === id ? { ...e, ...data } as Expense : e);
      saveCache(next);
      return next;
    });
    if (!isOnline || user?.isOffline) {
      toast.success('Mis à jour localement');
      return;
    }
    try {
      const upd: any = {};
      if (data.description !== undefined) upd.description = data.description;
      if (data.category !== undefined) upd.category = data.category;
      if (data.amount !== undefined) upd.amount = data.amount;
      if (data.currency !== undefined) upd.currency = data.currency;
      if (data.expenseDate !== undefined) upd.expense_date = data.expenseDate;
      if (data.supplier !== undefined) upd.supplier = data.supplier;
      if (data.paymentMethod !== undefined) upd.payment_method = data.paymentMethod;
      if (data.notes !== undefined) upd.notes = data.notes;
      if (data.invoiceId !== undefined) upd.invoice_id = data.invoiceId;
      if (data.clientId !== undefined) upd.client_id = data.clientId;
      if (data.expenseType !== undefined) upd.expense_type = data.expenseType;
      const { error } = await supabase.from('expenses' as any).update(upd).eq('id', id);
      if (error) throw error;
      toast.success('Dépense mise à jour');
    } catch (err: any) {
      console.error('Error updating expense:', err);
      toast.error('Erreur lors de la mise à jour');
    }
  };

  const deleteExpense = async (id: string) => {
    setExpenses(prev => {
      const next = prev.filter(e => e.id !== id);
      saveCache(next);
      return next;
    });
    if (!isOnline || user?.isOffline) {
      toast.success('Supprimée localement');
      return;
    }
    try {
      const { error } = await supabase.from('expenses' as any).delete().eq('id', id);
      if (error) throw error;
      toast.success('Dépense supprimée');
    } catch (err) {
      console.error('Error deleting expense:', err);
      toast.error('Erreur lors de la suppression');
    }
  };

  return { expenses, loading, createExpense, updateExpense, deleteExpense, refetch: fetchExpenses };
}