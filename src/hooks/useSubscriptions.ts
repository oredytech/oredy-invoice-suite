import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';
import { RecurrenceFrequency } from '@/types/invoice';
import {
  saveSubscriptionOffline,
  getSubscriptionsOffline,
  deleteSubscriptionOffline,
  bulkSaveSubscriptions,
  addToSyncQueue,
  getSyncQueue,
} from '@/lib/offlineDatabase';

export interface Subscription {
  id: string;
  userId: string;
  clientId?: string;
  clientName: string;
  serviceName: string;
  serviceInstance?: string;
  frequency: RecurrenceFrequency;
  amount: number;
  currency: string;
  providerName?: string;
  providerCost: number;
  providerCostFrequency: 'period' | 'monthly';
  isOwnService: boolean;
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
    case 'weekly': date.setDate(date.getDate() + 7); break;
    case 'monthly': date.setMonth(date.getMonth() + 1); break;
    case 'quarterly': date.setMonth(date.getMonth() + 3); break;
    case 'yearly': date.setFullYear(date.getFullYear() + 1); break;
  }
  return date.toISOString().split('T')[0];
}

/**
 * Nombre de périodes comptées entre le début et l'échéance.
 * Toute période entamée est comptée entièrement (ex: 10 sept → 10 oct = 1 mois).
 */
export function countPeriods(
  startDate: string,
  endDate: string,
  frequency: RecurrenceFrequency
): number {
  if (!startDate || !endDate) return 0;
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) return 0;

  const days = (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24);
  const months =
    (end.getFullYear() - start.getFullYear()) * 12 +
    (end.getMonth() - start.getMonth()) +
    (end.getDate() > start.getDate() ? 1 : 0);

  switch (frequency) {
    case 'weekly': return Math.max(1, Math.ceil(days / 7));
    case 'monthly': return Math.max(1, months);
    case 'quarterly': return Math.max(1, Math.ceil(months / 3));
    case 'yearly': return Math.max(1, Math.ceil(months / 12));
    default: return 1;
  }
}

/** Libellé de la durée comptée, ex. "1 mois compté". */
export function periodLabel(frequency: RecurrenceFrequency, count: number): string {
  const units: Record<RecurrenceFrequency, [string, string]> = {
    weekly: ['semaine', 'semaines'],
    monthly: ['mois', 'mois'],
    quarterly: ['trimestre', 'trimestres'],
    yearly: ['année', 'années'],
  };
  const [one, many] = units[frequency];
  return `${count} ${count > 1 ? many : one}`;
}

function mapSub(s: any): Subscription {
  return {
    id: s.id,
    userId: s.user_id || s.userId,
    clientId: s.client_id || s.clientId,
    clientName: s.client_name || s.clientName,
    serviceName: s.service_name || s.serviceName,
    serviceInstance: s.service_instance ?? s.serviceInstance ?? '',
    frequency: (s.frequency || 'monthly') as RecurrenceFrequency,
    amount: Number(s.amount ?? 0),
    currency: s.currency || 'USD',
    providerName: s.provider_name ?? s.providerName ?? '',
    providerCost: Number(s.provider_cost ?? s.providerCost ?? 0),
    providerCostFrequency: (s.provider_cost_frequency ?? s.providerCostFrequency ?? 'period') as 'period' | 'monthly',
    isOwnService: s.is_own_service ?? s.isOwnService ?? false,
    startDate: s.start_date || s.startDate,
    nextDueDate: s.next_due_date || s.nextDueDate,
    endDate: s.end_date || s.endDate,
    paymentMethod: s.payment_method || s.paymentMethod,
    isActive: s.is_active ?? s.isActive ?? true,
    autoRenew: s.auto_renew ?? s.autoRenew ?? true,
    generatedCount: s.generated_count ?? s.generatedCount ?? 0,
    lastGeneratedAt: s.last_generated_at || s.lastGeneratedAt,
    notes: s.notes,
    createdAt: s.created_at || s.createdAt,
    updatedAt: s.updated_at || s.updatedAt,
  };
}

export function useSubscriptions() {
  const { user, isOnline } = useOfflineAuth();
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFromCloud = useCallback(async (): Promise<Subscription[]> => {
    if (!user) return [];
    const { data, error } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('user_id', user.id)
      .order('next_due_date', { ascending: true });
    if (error) throw error;
    const mapped = (data || []).map(mapSub);
    const pending = (await getSyncQueue()).filter(q => q.type === 'subscription' && q.data.userId === user.id);
    const merged = new Map(mapped.map(s => [s.id, s]));
    for (const q of pending) {
      if (q.action === 'delete') merged.delete(q.data.id);
      else merged.set(q.data.id, mapSub(q.data));
    }
    const result = [...merged.values()];
    await bulkSaveSubscriptions(result);
    return result;
  }, [user]);

  const fetchSubscriptions = useCallback(async () => {
    if (!user?.id) { setSubscriptions([]); setLoading(false); return; }
    setLoading(true);
    try {
      const local = await getSubscriptionsOffline(user.id);
      if (local.length > 0) setSubscriptions(local.map(mapSub));

      if (isOnline && !user.isOffline) {
        try {
          const cloud = await fetchFromCloud();
          setSubscriptions(cloud);
        } catch { console.log('Using local subscriptions'); }
      }
    } catch (error) {
      console.error('Error fetching subscriptions:', error);
    } finally {
      setLoading(false);
    }
  }, [user, isOnline, fetchFromCloud]);

  useEffect(() => { fetchSubscriptions(); }, [fetchSubscriptions]);

  const createSubscription = async (
    data: Omit<Subscription, 'id' | 'userId' | 'createdAt' | 'updatedAt' | 'generatedCount' | 'lastGeneratedAt'>
  ) => {
    if (!user?.id) { toast.error('Vous devez être connecté'); return null; }

    const newSub: Subscription = {
      ...data,
      id: crypto.randomUUID(),
      userId: user.id,
      generatedCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      await saveSubscriptionOffline(newSub);
      setSubscriptions(prev => [...prev, newSub].sort((a, b) => new Date(a.nextDueDate).getTime() - new Date(b.nextDueDate).getTime()));

      if (isOnline && !user.isOffline) {
        try {
          const { error } = await supabase.from('subscriptions').insert({
            id: newSub.id, user_id: user.id,
            client_id: data.clientId, client_name: data.clientName,
            service_name: data.serviceName, frequency: data.frequency,
            service_instance: data.serviceInstance || '',
            amount: data.amount, currency: data.currency,
            provider_name: data.providerName || null,
            provider_cost: data.isOwnService ? 0 : data.providerCost,
            provider_cost_frequency: data.providerCostFrequency,
            is_own_service: data.isOwnService,
            start_date: data.startDate, next_due_date: data.nextDueDate,
            end_date: data.endDate || null, payment_method: data.paymentMethod || null,
            is_active: data.isActive, auto_renew: data.autoRenew,
            notes: data.notes || null,
          });
          if (error) throw error;
        } catch (e) { await addToSyncQueue('subscription', 'create', newSub); }
      } else {
        await addToSyncQueue('subscription', 'create', newSub);
      }

      toast.success('Abonnement créé!');
      return newSub;
    } catch (error) {
      console.error('Error creating subscription:', error);
      toast.error('Erreur lors de la création');
      return null;
    }
  };

  const updateSubscription = async (id: string, data: Partial<Subscription>) => {
    const existing = subscriptions.find(s => s.id === id);
    if (!existing) return false;

    const updated = { ...existing, ...data, updatedAt: new Date().toISOString() };

    try {
      await saveSubscriptionOffline(updated);
      setSubscriptions(prev => prev.map(s => s.id === id ? updated : s));

      if (isOnline && !user?.isOffline) {
        try {
          const updateData: any = {};
          if (data.clientName !== undefined) updateData.client_name = data.clientName;
          if (data.clientId !== undefined) updateData.client_id = data.clientId || null;
          if (data.serviceName !== undefined) updateData.service_name = data.serviceName;
          if (data.serviceInstance !== undefined) updateData.service_instance = data.serviceInstance;
          if (data.frequency !== undefined) updateData.frequency = data.frequency;
          if (data.amount !== undefined) updateData.amount = data.amount;
          if (data.currency !== undefined) updateData.currency = data.currency;
          if (data.providerName !== undefined) updateData.provider_name = data.providerName || null;
          if (data.providerCost !== undefined || data.isOwnService !== undefined) updateData.provider_cost = data.isOwnService ? 0 : (data.providerCost ?? existing.providerCost);
          if (data.providerCostFrequency !== undefined) updateData.provider_cost_frequency = data.providerCostFrequency;
          if (data.isOwnService !== undefined) updateData.is_own_service = data.isOwnService;
          if (data.startDate !== undefined) updateData.start_date = data.startDate;
          if (data.endDate !== undefined) updateData.end_date = data.endDate || null;
          if (data.notes !== undefined) updateData.notes = data.notes;
          if (data.paymentMethod !== undefined) updateData.payment_method = data.paymentMethod;
          if (data.nextDueDate !== undefined) updateData.next_due_date = data.nextDueDate;
          if (data.isActive !== undefined) updateData.is_active = data.isActive;
          if (data.autoRenew !== undefined) updateData.auto_renew = data.autoRenew;
          if (data.generatedCount !== undefined) updateData.generated_count = data.generatedCount;
          if (data.lastGeneratedAt !== undefined) updateData.last_generated_at = data.lastGeneratedAt;
          const { error } = await supabase.from('subscriptions').update(updateData).eq('id', id);
          if (error) throw error;
        } catch (e) { await addToSyncQueue('subscription', 'update', updated); }
      } else {
        await addToSyncQueue('subscription', 'update', updated);
      }

      return true;
    } catch (error) {
      console.error('Error updating subscription:', error);
      toast.error('Erreur lors de la mise à jour');
      return false;
    }
  };

  const deleteSubscription = async (id: string) => {
    try {
      await deleteSubscriptionOffline(id);
      setSubscriptions(prev => prev.filter(s => s.id !== id));

      if (isOnline && !user?.isOffline) {
        try {
          const { error } = await supabase.from('subscriptions').delete().eq('id', id);
          if (error) throw error;
        } catch (e) { await addToSyncQueue('subscription', 'delete', { id }); }
      } else {
        await addToSyncQueue('subscription', 'delete', { id });
      }

      toast.success('Abonnement supprimé');
      return true;
    } catch (error) {
      console.error('Error deleting subscription:', error);
      toast.error('Erreur lors de la suppression');
      return false;
    }
  };

  const toggleActive = async (id: string) => {
    const sub = subscriptions.find(s => s.id === id);
    if (sub) await updateSubscription(id, { isActive: !sub.isActive });
  };

  const getDueSubscriptions = () => {
    const today = new Date().toISOString().split('T')[0];
    return subscriptions.filter(s => s.isActive && s.nextDueDate <= today);
  };

  const getSubscriptionsForClient = (clientName: string) =>
    subscriptions.filter(s => s.clientName.toLowerCase() === clientName.toLowerCase());

  const getSubscriberCount = (serviceName: string) =>
    subscriptions.filter(s => s.serviceName.toLowerCase() === serviceName.toLowerCase() && s.isActive).length;

  const renameService = async (previousName: string, newName: string) => {
    const previousKey = previousName.trim().toLowerCase();
    const targets = subscriptions.filter(s => s.serviceName.trim().toLowerCase() === previousKey);
    for (const sub of targets) {
      if (!await updateSubscription(sub.id, { serviceName: newName.trim() })) return false;
    }
    return true;
  };

  const getUniqueServices = () => {
    const serviceMap = new Map<string, { name: string; subscriberCount: number; totalRevenue: number }>();
    subscriptions.forEach(s => {
      const key = s.serviceName.trim().toLowerCase();
      const existing = serviceMap.get(key);
      if (existing) {
        existing.subscriberCount += s.isActive ? 1 : 0;
        existing.totalRevenue += s.amount;
      } else {
        serviceMap.set(key, { name: s.serviceName, subscriberCount: s.isActive ? 1 : 0, totalRevenue: s.amount });
      }
    });
    return Array.from(serviceMap.values());
  };

  return {
    subscriptions, loading, createSubscription, updateSubscription, deleteSubscription,
    toggleActive, getDueSubscriptions, getSubscriptionsForClient, getSubscriberCount,
    getUniqueServices, renameService, refetch: fetchSubscriptions,
  };
}
