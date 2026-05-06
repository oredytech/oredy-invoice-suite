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
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function useExpenses() {
  const { user, isOnline } = useOfflineAuth();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchExpenses = useCallback(async () => {
    if (!user || !isOnline || user.isOffline) {
      setExpenses([]);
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
      setExpenses(((data as any[]) || []).map(mapExpense));
    } catch (err) {
      console.error('Error fetching expenses:', err);
    } finally {
      setLoading(false);
    }
  }, [user, isOnline]);

  useEffect(() => { fetchExpenses(); }, [fetchExpenses]);

  const createExpense = async (data: Partial<Expense>): Promise<string | null> => {
    if (!user) return null;
    const type = data.expenseType || (data.invoiceId ? 'invoice' : 'other');
    if (type === 'invoice' && !data.invoiceId) {
      toast.error('La facture est obligatoire pour ce type de dépense');
      return null;
    }
    try {
      const { data: row, error } = await supabase
        .from('expenses' as any)
        .insert({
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
        })
        .select()
        .single();
      if (error) throw error;
      const mapped = mapExpense(row);
      setExpenses(prev => [mapped, ...prev]);
      toast.success('Dépense enregistrée');
      return mapped.id;
    } catch (err: any) {
      console.error('Error creating expense:', err);
      toast.error(err.message || 'Erreur lors de l\'enregistrement');
      return null;
    }
  };

  const updateExpense = async (id: string, data: Partial<Expense>) => {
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
      setExpenses(prev => prev.map(e => e.id === id ? { ...e, ...data } as Expense : e));
      toast.success('Dépense mise à jour');
    } catch (err: any) {
      console.error('Error updating expense:', err);
      toast.error('Erreur lors de la mise à jour');
    }
  };

  const deleteExpense = async (id: string) => {
    try {
      const { error } = await supabase.from('expenses' as any).delete().eq('id', id);
      if (error) throw error;
      setExpenses(prev => prev.filter(e => e.id !== id));
      toast.success('Dépense supprimée');
    } catch (err) {
      console.error('Error deleting expense:', err);
      toast.error('Erreur lors de la suppression');
    }
  };

  return { expenses, loading, createExpense, updateExpense, deleteExpense, refetch: fetchExpenses };
}