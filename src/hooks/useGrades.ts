import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';

export interface Grade {
  id: string;
  student_id: string;
  subject_id: string;
  class_id: string;
  school_year_id: string;
  period: string;
  grade: number | null;
  max_grade: number;
  comment: string | null;
}

export function useGrades(classId?: string, period?: string, schoolYearId?: string) {
  const { user } = useOfflineAuth();
  const [grades, setGrades] = useState<Grade[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    if (!user) return;
    let q = supabase.from('grades' as any).select('*').eq('user_id', user.id);
    if (classId) q = q.eq('class_id', classId);
    if (period) q = q.eq('period', period);
    if (schoolYearId) q = q.eq('school_year_id', schoolYearId);
    const { data } = await q;
    setGrades((data as any) || []);
    setLoading(false);
  }, [user, classId, period, schoolYearId]);

  const upsertGrade = async (g: Omit<Grade, 'id'>) => {
    if (!user) return;
    // Check if grade exists
    const { data: existing } = await supabase.from('grades' as any).select('id')
      .eq('student_id', g.student_id).eq('subject_id', g.subject_id)
      .eq('class_id', g.class_id).eq('period', g.period).single();

    if (existing) {
      await supabase.from('grades' as any).update({ grade: g.grade, comment: g.comment, max_grade: g.max_grade } as any).eq('id', (existing as any).id);
    } else {
      await supabase.from('grades' as any).insert({ ...g, user_id: user.id } as any);
    }
    fetch();
  };

  const bulkSave = async (gradesList: Omit<Grade, 'id'>[]) => {
    for (const g of gradesList) {
      await upsertGrade(g);
    }
    toast.success('Notes enregistrées');
  };

  return { grades, loading, fetch, upsertGrade, bulkSave };
}
