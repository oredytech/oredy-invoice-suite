import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';

export interface FeeType {
  id: string;
  name: string;
  amount: number;
  currency: string;
  description: string | null;
  is_mandatory: boolean;
  school_year_id: string | null;
}

export interface FeePayment {
  id: string;
  student_id: string;
  fee_type_id: string;
  school_year_id: string;
  amount_paid: number;
  payment_date: string;
  payment_method: string | null;
  receipt_number: string | null;
  notes: string | null;
}

export function useSchoolFees(schoolYearId?: string) {
  const { user } = useOfflineAuth();
  const [feeTypes, setFeeTypes] = useState<FeeType[]>([]);
  const [payments, setPayments] = useState<FeePayment[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFeeTypes = useCallback(async () => {
    if (!user) return;
    let q = supabase.from('school_fee_types' as any).select('*').eq('user_id', user.id);
    if (schoolYearId) q = q.eq('school_year_id', schoolYearId);
    const { data } = await q.order('name');
    setFeeTypes((data as any) || []);
    setLoading(false);
  }, [user, schoolYearId]);

  const fetchPayments = useCallback(async (studentId?: string) => {
    if (!user) return;
    let q = supabase.from('school_fee_payments' as any).select('*').eq('user_id', user.id);
    if (studentId) q = q.eq('student_id', studentId);
    if (schoolYearId) q = q.eq('school_year_id', schoolYearId);
    const { data } = await q.order('payment_date', { ascending: false });
    setPayments((data as any) || []);
  }, [user, schoolYearId]);

  useEffect(() => { fetchFeeTypes(); }, [fetchFeeTypes]);

  const createFeeType = async (f: Omit<FeeType, 'id'>) => {
    if (!user) return;
    const { error } = await supabase.from('school_fee_types' as any).insert({ ...f, user_id: user.id } as any);
    if (error) toast.error('Erreur'); else { toast.success('Type de frais créé'); fetchFeeTypes(); }
  };

  const updateFeeType = async (id: string, updates: Partial<FeeType>) => {
    const { error } = await supabase.from('school_fee_types' as any).update(updates as any).eq('id', id);
    if (error) toast.error('Erreur'); else { toast.success('Mis à jour'); fetchFeeTypes(); }
  };

  const removeFeeType = async (id: string) => {
    const { error } = await supabase.from('school_fee_types' as any).delete().eq('id', id);
    if (error) toast.error('Erreur'); else { toast.success('Supprimé'); fetchFeeTypes(); }
  };

  const addPayment = async (p: Omit<FeePayment, 'id'>) => {
    if (!user) return;
    const { error } = await supabase.from('school_fee_payments' as any).insert({ ...p, user_id: user.id } as any);
    if (error) { toast.error('Erreur'); console.error(error); } else { toast.success('Paiement enregistré'); fetchPayments(p.student_id); }
  };

  return { feeTypes, payments, loading, createFeeType, updateFeeType, removeFeeType, addPayment, fetchPayments, refetch: fetchFeeTypes };
}
