import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';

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

export function useSubscriptionServices() {
  const { user } = useOfflineAuth();
  const [services, setServices] = useState<SubscriptionService[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchServices = useCallback(async () => {
    if (!user?.id) { setServices([]); setLoading(false); return; }
    try {
      const { data, error } = await supabase
        .from('subscription_services' as any)
        .select('*')
        .eq('user_id', user.id)
        .order('name', { ascending: true });
      if (error) throw error;
      setServices((data || []).map((row: any) => ({
        id: row.id,
        userId: row.user_id,
        name: row.name,
        description: row.description,
        defaultPrice: Number(row.default_price),
        defaultCurrency: row.default_currency,
        defaultFrequency: row.default_frequency,
        isActive: row.is_active,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })));
    } catch (e) {
      console.error('Error fetching subscription services:', e);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => { fetchServices(); }, [fetchServices]);

  const createService = async (data: { name: string; description?: string; defaultPrice?: number; defaultCurrency?: string; defaultFrequency?: string }) => {
    if (!user?.id) return null;
    try {
      const { data: result, error } = await supabase
        .from('subscription_services' as any)
        .insert({
          user_id: user.id,
          name: data.name,
          description: data.description || null,
          default_price: data.defaultPrice || 0,
          default_currency: data.defaultCurrency || 'USD',
          default_frequency: data.defaultFrequency || 'monthly',
        })
        .select()
        .single();
      if (error) throw error;
      toast.success('Service créé');
      await fetchServices();
      return result;
    } catch (e) {
      console.error('Error creating service:', e);
      toast.error('Erreur lors de la création');
      return null;
    }
  };

  const deleteService = async (id: string) => {
    try {
      const { error } = await supabase.from('subscription_services' as any).delete().eq('id', id);
      if (error) throw error;
      toast.success('Service supprimé');
      await fetchServices();
    } catch (e) {
      console.error('Error deleting service:', e);
      toast.error('Erreur de suppression');
    }
  };

  return { services, loading, createService, deleteService, refetch: fetchServices };
}
