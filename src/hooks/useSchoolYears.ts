import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';

export interface SchoolYear {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
}

export function useSchoolYears() {
  const { user } = useOfflineAuth();
  const [schoolYears, setSchoolYears] = useState<SchoolYear[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from('school_years' as any)
      .select('*')
      .eq('user_id', user.id)
      .order('start_date', { ascending: false });
    if (error) { console.error(error); }
    else setSchoolYears((data as any) || []);
    setLoading(false);
  }, [user]);

  useEffect(() => { fetch(); }, [fetch]);

  const activeYear = schoolYears.find(y => y.is_active) || schoolYears[0] || null;

  const create = async (year: Omit<SchoolYear, 'id'>) => {
    if (!user) return;
    const { error } = await supabase.from('school_years' as any).insert({ ...year, user_id: user.id } as any);
    if (error) { toast.error('Erreur'); console.error(error); }
    else { toast.success('Année scolaire créée'); fetch(); }
  };

  const update = async (id: string, updates: Partial<SchoolYear>) => {
    if (!user) return;
    const { error } = await supabase.from('school_years' as any).update(updates as any).eq('id', id);
    if (error) { toast.error('Erreur'); } else { toast.success('Mis à jour'); fetch(); }
  };

  const setActive = async (id: string) => {
    if (!user) return;
    // Deactivate all first
    await supabase.from('school_years' as any).update({ is_active: false } as any).eq('user_id', user.id);
    await supabase.from('school_years' as any).update({ is_active: true } as any).eq('id', id);
    toast.success('Année active mise à jour');
    fetch();
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from('school_years' as any).delete().eq('id', id);
    if (error) { toast.error('Erreur'); } else { toast.success('Supprimé'); fetch(); }
  };

  return { schoolYears, activeYear, loading, create, update, setActive, remove, refetch: fetch };
}
