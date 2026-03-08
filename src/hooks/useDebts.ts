import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';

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
  createdAt: string;
  updatedAt: string;
}

export function useDebts() {
  const { user } = useOfflineAuth();
  const [debts, setDebts] = useState<Debt[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchDebts = useCallback(async () => {
    if (!user?.id) { setDebts([]); setLoading(false); return; }
    try {
      const { data, error } = await supabase
        .from('debts')
        .select('*')
        .eq('user_id', user.id)
        .is('deleted_at', null)
        .order('due_date', { ascending: true });
      if (error) throw error;
      setDebts((data || []).map(mapDebt));
    } catch (e) {
      console.error('Error fetching debts:', e);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => { fetchDebts(); }, [fetchDebts]);

  const createDebt = async (data: Omit<Debt, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
    if (!user?.id) return null;
    try {
      const { data: result, error } = await supabase
        .from('debts')
        .insert({
          user_id: user.id,
          client_id: data.clientId || null,
          client_name: data.clientName,
          invoice_id: data.invoiceId || null,
          total_amount: data.totalAmount,
          paid_amount: data.paidAmount,
          remaining_amount: data.remainingAmount,
          currency: data.currency,
          due_date: data.dueDate,
          status: data.status,
          notes: data.notes || null,
          notification_sent: false,
          client_whatsapp: (data as any).clientWhatsapp || null,
          client_email: (data as any).clientEmail || null,
          product_service: (data as any).productService || null,
        })
        .select()
        .single();
      if (error) throw error;
      toast.success('Dette enregistrée');
      await fetchDebts();
      return result;
    } catch (e) {
      console.error('Error creating debt:', e);
      toast.error('Erreur lors de la création de la dette');
      return null;
    }
  };

  const updateDebt = async (id: string, data: Partial<Debt>) => {
    try {
      const updateData: any = {};
      if (data.paidAmount !== undefined) updateData.paid_amount = data.paidAmount;
      if (data.remainingAmount !== undefined) updateData.remaining_amount = data.remainingAmount;
      if (data.status !== undefined) updateData.status = data.status;
      if (data.notes !== undefined) updateData.notes = data.notes;
      if (data.notificationSent !== undefined) updateData.notification_sent = data.notificationSent;
      if (data.dueDate !== undefined) updateData.due_date = data.dueDate;
      if (data.clientWhatsapp !== undefined) updateData.client_whatsapp = data.clientWhatsapp;
      if (data.clientEmail !== undefined) updateData.client_email = data.clientEmail;
      if (data.productService !== undefined) updateData.product_service = data.productService;

      const { error } = await supabase.from('debts').update(updateData).eq('id', id);
      if (error) throw error;
      toast.success('Dette mise à jour');
      await fetchDebts();
      return true;
    } catch (e) {
      console.error('Error updating debt:', e);
      toast.error('Erreur de mise à jour');
      return false;
    }
  };

  const recordPayment = async (id: string, amount: number) => {
    const debt = debts.find(d => d.id === id);
    if (!debt) return false;
    const newPaid = debt.paidAmount + amount;
    const newRemaining = Math.max(0, debt.totalAmount - newPaid);
    const newStatus = newRemaining <= 0 ? 'paid' : 'partial';
    return updateDebt(id, { paidAmount: newPaid, remainingAmount: newRemaining, status: newStatus });
  };

  const deleteDebt = async (id: string) => {
    try {
      const { error } = await supabase.from('debts').update({ deleted_at: new Date().toISOString() } as any).eq('id', id);
      if (error) throw error;
      toast.success('Dette supprimée');
      await fetchDebts();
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

  return { debts, loading, createDebt, updateDebt, deleteDebt, recordPayment, getOverdueDebts, getPendingDebts, getTotalOwed, refetch: fetchDebts };
}

function mapDebt(row: any): Debt {
  return {
    id: row.id,
    userId: row.user_id,
    clientId: row.client_id,
    clientName: row.client_name,
    invoiceId: row.invoice_id,
    totalAmount: Number(row.total_amount),
    paidAmount: Number(row.paid_amount),
    remainingAmount: Number(row.remaining_amount),
    currency: row.currency,
    dueDate: row.due_date,
    status: row.status,
    notes: row.notes,
    notificationSent: row.notification_sent,
    clientWhatsapp: row.client_whatsapp,
    clientEmail: row.client_email,
    productService: row.product_service,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
