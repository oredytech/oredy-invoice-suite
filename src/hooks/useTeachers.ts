import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';

export interface Teacher {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  subject_id: string | null;
  salary_amount: number;
  salary_currency: string;
  hire_date: string | null;
  is_active: boolean;
  notes: string | null;
}

export interface TeacherPayment {
  id: string;
  teacher_id: string;
  amount: number;
  currency: string;
  payment_date: string;
  period: string | null;
  payment_method: string | null;
  notes: string | null;
}

export function useTeachers() {
  const { user } = useOfflineAuth();
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [payments, setPayments] = useState<TeacherPayment[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTeachers = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase.from('teachers' as any).select('*').eq('user_id', user.id).order('last_name');
    setTeachers((data as any) || []);
    setLoading(false);
  }, [user]);

  const fetchPayments = useCallback(async (teacherId?: string) => {
    if (!user) return;
    let q = supabase.from('teacher_payments' as any).select('*').eq('user_id', user.id);
    if (teacherId) q = q.eq('teacher_id', teacherId);
    const { data } = await q.order('payment_date', { ascending: false });
    setPayments((data as any) || []);
  }, [user]);

  useEffect(() => { fetchTeachers(); }, [fetchTeachers]);

  const create = async (t: Omit<Teacher, 'id'>) => {
    if (!user) return;
    const { error } = await supabase.from('teachers' as any).insert({ ...t, user_id: user.id } as any);
    if (error) { toast.error('Erreur'); console.error(error); } else { toast.success('Enseignant ajouté'); fetchTeachers(); }
  };

  const update = async (id: string, updates: Partial<Teacher>) => {
    if (!user) return;
    const { error } = await supabase.from('teachers' as any).update(updates as any).eq('id', id);
    if (error) toast.error('Erreur'); else { toast.success('Mis à jour'); fetchTeachers(); }
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from('teachers' as any).delete().eq('id', id);
    if (error) toast.error('Erreur'); else { toast.success('Supprimé'); fetchTeachers(); }
  };

  const addPayment = async (p: Omit<TeacherPayment, 'id'>) => {
    if (!user) return;
    const { error } = await supabase.from('teacher_payments' as any).insert({ ...p, user_id: user.id } as any);
    if (error) { toast.error('Erreur'); } else { toast.success('Paiement enregistré'); fetchPayments(p.teacher_id); }
  };

  return { teachers, payments, loading, create, update, remove, addPayment, fetchPayments, refetch: fetchTeachers };
}
