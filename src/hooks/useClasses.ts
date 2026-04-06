import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';

export interface SchoolClass {
  id: string;
  school_year_id: string;
  name: string;
  level: string | null;
  section: string | null;
  max_capacity: number;
  teacher_id: string | null;
}

export function useSchoolClasses(schoolYearId?: string) {
  const { user } = useOfflineAuth();
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    if (!user) return;
    let query = supabase.from('classes' as any).select('*').eq('user_id', user.id);
    if (schoolYearId) query = query.eq('school_year_id', schoolYearId);
    const { data, error } = await query.order('name');
    if (error) console.error(error);
    else setClasses((data as any) || []);
    setLoading(false);
  }, [user, schoolYearId]);

  useEffect(() => { fetch(); }, [fetch]);

  const create = async (cls: Omit<SchoolClass, 'id'>) => {
    if (!user) return;
    const { error } = await supabase.from('classes' as any).insert({ ...cls, user_id: user.id } as any);
    if (error) { toast.error('Erreur'); console.error(error); }
    else { toast.success('Classe créée'); fetch(); }
  };

  const update = async (id: string, updates: Partial<SchoolClass>) => {
    if (!user) return;
    const { error } = await supabase.from('classes' as any).update(updates as any).eq('id', id);
    if (error) toast.error('Erreur'); else { toast.success('Mis à jour'); fetch(); }
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from('classes' as any).delete().eq('id', id);
    if (error) toast.error('Erreur'); else { toast.success('Supprimé'); fetch(); }
  };

  return { classes, loading, create, update, remove, refetch: fetch };
}
