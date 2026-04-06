import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';

export interface Announcement {
  id: string;
  title: string;
  content: string;
  target_audience: string;
  priority: string;
  is_published: boolean;
  published_at: string | null;
  expires_at: string | null;
  created_at: string;
}

export function useAnnouncements() {
  const { user } = useOfflineAuth();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase.from('announcements' as any).select('*').eq('user_id', user.id).order('created_at', { ascending: false });
    setAnnouncements((data as any) || []);
    setLoading(false);
  }, [user]);

  useEffect(() => { fetch(); }, [fetch]);

  const create = async (a: Partial<Announcement>) => {
    if (!user) return;
    const { error } = await supabase.from('announcements' as any).insert({ ...a, user_id: user.id } as any);
    if (error) toast.error('Erreur'); else { toast.success('Annonce créée'); fetch(); }
  };

  const update = async (id: string, updates: Partial<Announcement>) => {
    const { error } = await supabase.from('announcements' as any).update(updates as any).eq('id', id);
    if (error) toast.error('Erreur'); else { toast.success('Mis à jour'); fetch(); }
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from('announcements' as any).delete().eq('id', id);
    if (error) toast.error('Erreur'); else { toast.success('Supprimé'); fetch(); }
  };

  const publish = async (id: string) => {
    await supabase.from('announcements' as any).update({ is_published: true, published_at: new Date().toISOString() } as any).eq('id', id);
    toast.success('Annonce publiée');
    fetch();
  };

  return { announcements, loading, create, update, remove, publish, refetch: fetch };
}
