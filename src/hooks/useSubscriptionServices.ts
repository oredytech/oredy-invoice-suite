import { loadLocalFirst, watchLocalCache, networkSignal } from '@/lib/localFirst';
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';
import {
  saveSubscriptionServiceOffline,
  getSubscriptionServicesOffline,
  deleteSubscriptionServiceOffline,
  bulkSaveSubscriptionServices,
  addToSyncQueue,
  getSyncQueue,
} from '@/lib/offlineDatabase';

export interface SubscriptionService {
  id: string;
  userId: string;
  name: string;
  description?: string;
  defaultPrice: number;
  defaultCurrency: string;
  defaultFrequency: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

function mapService(row: any): SubscriptionService {
  return {
    id: row.id,
    userId: row.user_id || row.userId,
    name: row.name,
    description: row.description,
    defaultPrice: Number(row.default_price ?? row.defaultPrice ?? 0),
    defaultCurrency: row.default_currency || row.defaultCurrency || 'USD',
    defaultFrequency: row.default_frequency || row.defaultFrequency || 'monthly',
    isActive: row.is_active ?? row.isActive ?? true,
    createdAt: row.created_at || row.createdAt,
    updatedAt: row.updated_at || row.updatedAt,
  };
}

export function useSubscriptionServices() {
  const { user, isOnline } = useOfflineAuth();
  const [services, setServices] = useState<SubscriptionService[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFromCloud = useCallback(async (): Promise<SubscriptionService[]> => {
    if (!user?.id) return [];
    const { data, error } = await supabase
      .from('subscription_services')
      .select('*')
      .eq('user_id', user.id)
      .order('name', { ascending: true }).abortSignal(networkSignal());
    if (error) throw error;
    const mapped = (data || []).map(mapService);
    const pending = (await getSyncQueue()).filter(q => q.type === 'subscription_service' && q.data.userId === user.id);
    const merged = new Map(mapped.map(s => [s.id, s]));
    for (const q of pending) {
      if (q.action === 'delete') merged.delete(q.data.id);
      else merged.set(q.data.id, mapService(q.data));
    }
    const result = [...merged.values()];
    await bulkSaveSubscriptionServices(result);
    return result;
  }, [user?.id]);

  const fetchServices = useCallback(async () => {
    if (!user?.id) { setServices([]); setLoading(false); return; }
    try {
      await loadLocalFirst({
        key: `${user.id}:services`,
        readLocal: async () => {
          const local = await getSubscriptionServicesOffline(user.id);
          return await (local => local.map(mapService))(local);
        },
        publish: setServices,
        ready: () => setLoading(false),
        refresh: isOnline && !user.isOffline ? fetchFromCloud : undefined,
      });
    } catch (error) { console.error('Local services read failed:', error); }
  }, [user?.id, user?.isOffline, isOnline, fetchFromCloud]);

  useEffect(() => {
    void fetchServices();
    if (!user) return;
    return watchLocalCache(`${user.id}:services`, async () => (await getSubscriptionServicesOffline(user.id)).map(mapService), setServices);
  }, [fetchServices]);

  const createService = async (data: { name: string; description?: string; defaultPrice?: number; defaultCurrency?: string; defaultFrequency?: string }) => {
    if (!user?.id) return null;

    const newService: SubscriptionService = {
      id: crypto.randomUUID(),
      userId: user.id,
      name: data.name,
      description: data.description,
      defaultPrice: data.defaultPrice || 0,
      defaultCurrency: data.defaultCurrency || 'USD',
      defaultFrequency: data.defaultFrequency || 'monthly',
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      await saveSubscriptionServiceOffline(newService);
      setServices(prev => [...prev, newService].sort((a, b) => a.name.localeCompare(b.name)));

      await addToSyncQueue('subscription_service', 'create', newService);

      toast.success('Service créé');
      return newService;
    } catch (e) {
      console.error('Error creating service:', e);
      toast.error('Erreur lors de la création');
      return null;
    }
  };

  const updateService = async (id: string, data: { name?: string; description?: string; defaultPrice?: number; defaultCurrency?: string; defaultFrequency?: string }) => {
    const existing = services.find(s => s.id === id);
    if (!existing) return;

    const updated = {
      ...existing,
      ...data,
      defaultPrice: data.defaultPrice ?? existing.defaultPrice,
      defaultCurrency: data.defaultCurrency ?? existing.defaultCurrency,
      defaultFrequency: data.defaultFrequency ?? existing.defaultFrequency,
      updatedAt: new Date().toISOString(),
    };

    try {
      await saveSubscriptionServiceOffline(updated);
      setServices(prev => prev.map(s => s.id === id ? updated : s));

      await addToSyncQueue('subscription_service', 'update', updated);

      toast.success('Service mis à jour');
      return true;
    } catch (e) {
      console.error('Error updating service:', e);
      toast.error('Erreur de mise à jour');
      return false;
    }
  };

  const deleteService = async (id: string) => {
    try {
      await deleteSubscriptionServiceOffline(id);
      setServices(prev => prev.filter(s => s.id !== id));

      await addToSyncQueue('subscription_service', 'delete', { id, userId: user?.id });

      toast.success('Service supprimé');
    } catch (e) {
      console.error('Error deleting service:', e);
      toast.error('Erreur de suppression');
    }
  };

  return { services, loading, createService, updateService, deleteService, refetch: fetchServices };
}
