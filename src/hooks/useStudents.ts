import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';

export interface Student {
  id: string;
  user_id: string;
  matricule: string;
  first_name: string;
  last_name: string;
  date_of_birth: string | null;
  gender: string | null;
  photo_url: string | null;
  address: string | null;
  city: string | null;
  previous_school: string | null;
  health_info: string | null;
  parent_name: string;
  parent_phone: string | null;
  parent_email: string | null;
  parent_address: string | null;
  parent_profession: string | null;
  parent_relationship: string | null;
  class_id: string | null;
  school_year_id: string | null;
  enrollment_date: string;
  status: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export function useStudents(classId?: string, schoolYearId?: string) {
  const { user } = useOfflineAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchStudents = useCallback(async () => {
    if (!user) return;
    let q = supabase.from('students' as any).select('*').eq('user_id', user.id);
    if (classId) q = q.eq('class_id', classId);
    if (schoolYearId) q = q.eq('school_year_id', schoolYearId);
    const { data, error } = await q.order('last_name', { ascending: true });
    if (error) console.error(error);
    else setStudents((data as any) || []);
    setLoading(false);
  }, [user, classId, schoolYearId]);

  useEffect(() => { fetchStudents(); }, [fetchStudents]);

  const create = async (student: Omit<Student, 'id' | 'user_id' | 'matricule' | 'created_at' | 'updated_at'>) => {
    if (!user) return;
    // Generate matricule
    const { data: mat } = await supabase.rpc('generate_student_matricule' as any, { p_user_id: user.id });
    const matricule = (mat as any) || `E${Date.now()}`;
    
    const { error } = await supabase.from('students' as any).insert({
      ...student,
      user_id: user.id,
      matricule,
    } as any);
    if (error) { toast.error('Erreur lors de l\'ajout'); console.error(error); }
    else { toast.success('Élève ajouté avec succès'); fetchStudents(); }
  };

  const update = async (id: string, updates: Partial<Student>) => {
    const { error } = await supabase.from('students' as any).update(updates as any).eq('id', id);
    if (error) { toast.error('Erreur'); console.error(error); }
    else { toast.success('Élève mis à jour'); fetchStudents(); }
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from('students' as any).delete().eq('id', id);
    if (error) toast.error('Erreur');
    else { toast.success('Élève supprimé'); fetchStudents(); }
  };

  return { students, loading, create, update, remove, refetch: fetchStudents };
}
