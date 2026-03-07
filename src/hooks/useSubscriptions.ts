import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';
import { RecurrenceFrequency } from '@/types/invoice';

export interface Subscription {
  id: string;
  userId: string;
  clientId?: string;
  clientName: string;
  serviceName: string;
  frequency: RecurrenceFrequency;
  amount: number;
  currency: string;
  startDate: string;
  nextDueDate: string;
  endDate?: string;
  paymentMethod?: string;
  isActive: boolean;
  autoRenew: boolean;
  generatedCount: number;
  lastGeneratedAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export function calculateDueDate(startDate: string, frequency: RecurrenceFrequency): string {
  if (!startDate) return '';
  const date = new Date(startDate);
  if (isNaN(date.getTime())) return '';
  switch (frequency) {
    case 'weekly':
      date.setDate(date.getDate() + 7);
      break;
    case 'monthly':
      date.setMonth(date.getMonth() + 1);
      break;
    case 'quarterly':
      date.setMonth(date.getMonth() + 3);
      break;
    case 'yearly':
      date.setFullYear(date.getFullYear() + 1);
      break;
  }
  return date.toISOString().split('T')[0];
}

export function useSubscriptions() {
  const { user } = useOfflineAuth();
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSubscriptions = useCallback(async () => {
    if (!user?.id) {
      setSubscriptions([]);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('user_id', user.id)
        .order('next_due_date', { ascending: true });

      if (error) throw error;

      setSubscriptions(
        (data || []).map((s: any) => ({
          id: s.id,
          userId: s.user_id,
          clientId: s.client_id,
          clientName: s.client_name,
          serviceName: s.service_name,
          frequency: s.frequency as RecurrenceFrequency,
          amount: s.amount,
          currency: s.currency,
          startDate: s.start_date,
          nextDueDate: s.next_due_date,
          endDate: s.end_date,
          paymentMethod: s.payment_method,
          isActive: s.is_active,
          autoRenew: s.auto_renew,
          generatedCount: s.generated_count,
          lastGeneratedAt: s.last_generated_at,
          notes: s.notes,
          createdAt: s.created_at,
          updatedAt: s.updated_at,
        }))
      );
    } catch (error) {
      console.error('Error fetching subscriptions:', error);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchSubscriptions();
  }, [fetchSubscriptions]);

  const createSubscription = async (
    data: Omit<Subscription, 'id' | 'userId' | 'createdAt' | 'updatedAt' | 'generatedCount' | 'lastGeneratedAt'>
  ) => {
    if (!user?.id) {
      toast.error('Vous devez être connecté');
      return null;
    }

    try {
      const { data: result, error } = await supabase
        .from('subscriptions')
        .insert({
          user_id: user.id,
          client_id: data.clientId,
          client_name: data.clientName,
          service_name: data.serviceName,
          frequency: data.frequency,
          amount: data.amount,
          currency: data.currency,
          start_date: data.startDate,
          next_due_date: data.nextDueDate,
          end_date: data.endDate || null,
          payment_method: data.paymentMethod || null,
          is_active: data.isActive,
          auto_renew: data.autoRenew,
          notes: data.notes || null,
        })
        .select()
        .single();

      if (error) throw error;

      toast.success('Abonnement créé!');
      await fetchSubscriptions();
      return result;
    } catch (error) {
      console.error('Error creating subscription:', error);
      toast.error('Erreur lors de la création');
      return null;
    }
  };

  const updateSubscription = async (id: string, data: Partial<Subscription>) => {
    try {
      const updateData: any = {};
      if (data.clientName !== undefined) updateData.client_name = data.clientName;
      if (data.serviceName !== undefined) updateData.service_name = data.serviceName;
      if (data.frequency !== undefined) updateData.frequency = data.frequency;
      if (data.amount !== undefined) updateData.amount = data.amount;
      if (data.currency !== undefined) updateData.currency = data.currency;
      if (data.nextDueDate !== undefined) updateData.next_due_date = data.nextDueDate;
      if (data.isActive !== undefined) updateData.is_active = data.isActive;
      if (data.autoRenew !== undefined) updateData.auto_renew = data.autoRenew;
      if (data.generatedCount !== undefined) updateData.generated_count = data.generatedCount;
      if (data.lastGeneratedAt !== undefined) updateData.last_generated_at = data.lastGeneratedAt;

      const { error } = await supabase
        .from('subscriptions')
        .update(updateData)
        .eq('id', id);

      if (error) throw error;

      await fetchSubscriptions();
      return true;
    } catch (error) {
      console.error('Error updating subscription:', error);
      toast.error('Erreur lors de la mise à jour');
      return false;
    }
  };

  const deleteSubscription = async (id: string) => {
    try {
      const { error } = await supabase
        .from('subscriptions')
        .delete()
        .eq('id', id);

      if (error) throw error;

      toast.success('Abonnement supprimé');
      await fetchSubscriptions();
      return true;
    } catch (error) {
      console.error('Error deleting subscription:', error);
      toast.error('Erreur lors de la suppression');
      return false;
    }
  };

  const toggleActive = async (id: string) => {
    const sub = subscriptions.find(s => s.id === id);
    if (sub) {
      await updateSubscription(id, { isActive: !sub.isActive });
    }
  };

  const getDueSubscriptions = () => {
    const today = new Date().toISOString().split('T')[0];
    return subscriptions.filter(s => s.isActive && s.nextDueDate <= today);
  };

  const getSubscriptionsForClient = (clientName: string) => {
    return subscriptions.filter(
      s => s.clientName.toLowerCase() === clientName.toLowerCase()
    );
  };

  const getSubscriberCount = (serviceName: string) => {
    return subscriptions.filter(
      s => s.serviceName.toLowerCase() === serviceName.toLowerCase() && s.isActive
    ).length;
  };

  const getUniqueServices = () => {
    const serviceMap = new Map<string, { name: string; subscriberCount: number; totalRevenue: number }>();
    subscriptions.forEach(s => {
      const key = s.serviceName.toLowerCase();
      const existing = serviceMap.get(key);
      if (existing) {
        existing.subscriberCount += s.isActive ? 1 : 0;
        existing.totalRevenue += s.amount;
      } else {
        serviceMap.set(key, {
          name: s.serviceName,
          subscriberCount: s.isActive ? 1 : 0,
          totalRevenue: s.amount,
        });
      }
    });
    return Array.from(serviceMap.values());
  };

  return {
    subscriptions,
    loading,
    createSubscription,
    updateSubscription,
    deleteSubscription,
    toggleActive,
    getDueSubscriptions,
    getSubscriptionsForClient,
    getSubscriberCount,
    getUniqueServices,
    refetch: fetchSubscriptions,
  };
}
