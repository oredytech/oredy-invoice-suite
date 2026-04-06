import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';

export interface Enrollment {
  id: string;
  client_id: string;
  class_id: string;
  school_year_id: string;
  enrollment_date: string;
  status: string;
  notes: string | null;
}

export function useEnrollments(classId?: string, schoolYearId?: string) {
  const { user } = useOfflineAuth();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    if (!user) return;
    let q = supabase.from('student_enrollments' as any).select('*').eq('user_id', user.id);
    if (classId) q = q.eq('class_id', classId);
    if (schoolYearId) q = q.eq('school_year_id', schoolYearId);
    const { data } = await q.order('enrollment_date', { ascending: false });
    setEnrollments((data as any) || []);
    setLoading(false);
  }, [user, classId, schoolYearId]);

  const enroll = async (e: Omit<Enrollment, 'id'>) => {
    if (!user) return;
    const { error } = await supabase.from('student_enrollments' as any).insert({ ...e, user_id: user.id } as any);
    if (error) { toast.error(error.message.includes('duplicate') ? 'Élève déjà inscrit dans cette classe' : 'Erreur'); console.error(error); }
    else { toast.success('Élève inscrit'); fetch(); }
  };

  const unenroll = async (id: string) => {
    const { error } = await supabase.from('student_enrollments' as any).delete().eq('id', id);
    if (error) toast.error('Erreur'); else { toast.success('Inscription annulée'); fetch(); }
  };

  return { enrollments, loading, enroll, unenroll, refetch: fetch };
}
