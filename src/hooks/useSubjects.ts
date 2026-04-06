import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';

export interface Subject {
  id: string;
  name: string;
  coefficient: number;
  category: string | null;
  is_active: boolean;
}

export function useSubjects() {
  const { user } = useOfflineAuth();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    if (!user) return;
    const { data, error } = await supabase.from('subjects' as any).select('*').eq('user_id', user.id).order('name');
    if (error) console.error(error);
    else setSubjects((data as any) || []);
    setLoading(false);
  }, [user]);

  useEffect(() => { fetch(); }, [fetch]);

  const create = async (s: Omit<Subject, 'id'>) => {
    if (!user) return;
    const { error } = await supabase.from('subjects' as any).insert({ ...s, user_id: user.id } as any);
    if (error) { toast.error('Erreur'); } else { toast.success('Matière créée'); fetch(); }
  };

  const update = async (id: string, updates: Partial<Subject>) => {
    if (!user) return;
    const { error } = await supabase.from('subjects' as any).update(updates as any).eq('id', id);
    if (error) toast.error('Erreur'); else { toast.success('Mis à jour'); fetch(); }
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from('subjects' as any).delete().eq('id', id);
    if (error) toast.error('Erreur'); else { toast.success('Supprimé'); fetch(); }
  };

  return { subjects, loading, create, update, remove, refetch: fetch };
}
