import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';

export interface EnrollmentFormConfig {
  id: string;
  user_id: string;
  school_slug: string;
  school_name: string;
  school_logo_url: string | null;
  welcome_message: string | null;
  required_fields: string[];
  required_documents: string[];
  admission_conditions: string | null;
  is_open: boolean;
  max_enrollments: number | null;
}

export interface EnrollmentSubmission {
  id: string;
  form_config_id: string;
  owner_user_id: string;
  student_data: Record<string, any>;
  documents: any[];
  status: string;
  reviewed_at: string | null;
  reviewer_notes: string | null;
  created_at: string;
}

export function useEnrollmentFormConfig() {
  const { user } = useOfflineAuth();
  const [config, setConfig] = useState<EnrollmentFormConfig | null>(null);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from('enrollment_form_config' as any)
      .select('*')
      .eq('user_id', user.id)
      .limit(1)
      .maybeSingle();
    setConfig(data as any);
    setLoading(false);
  }, [user]);

  useEffect(() => { fetch(); }, [fetch]);

  const save = async (cfg: Partial<EnrollmentFormConfig>) => {
    if (!user) return;
    if (config) {
      const { error } = await supabase.from('enrollment_form_config' as any)
        .update(cfg as any).eq('id', config.id);
      if (error) { toast.error('Erreur'); console.error(error); }
      else { toast.success('Configuration sauvegardée'); fetch(); }
    } else {
      const { error } = await supabase.from('enrollment_form_config' as any)
        .insert({ ...cfg, user_id: user.id } as any);
      if (error) { toast.error('Erreur'); console.error(error); }
      else { toast.success('Formulaire créé'); fetch(); }
    }
  };

  return { config, loading, save, refetch: fetch };
}

export function useEnrollmentSubmissions() {
  const { user } = useOfflineAuth();
  const [submissions, setSubmissions] = useState<EnrollmentSubmission[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from('enrollment_submissions' as any)
      .select('*')
      .eq('owner_user_id', user.id)
      .order('created_at', { ascending: false });
    setSubmissions((data as any) || []);
    setLoading(false);
  }, [user]);

  useEffect(() => { fetch(); }, [fetch]);

  const updateStatus = async (id: string, status: string, notes?: string) => {
    const { error } = await supabase.from('enrollment_submissions' as any)
      .update({ status, reviewer_notes: notes || null, reviewed_at: new Date().toISOString() } as any)
      .eq('id', id);
    if (error) toast.error('Erreur');
    else { toast.success('Statut mis à jour'); fetch(); }
  };

  return { submissions, loading, updateStatus, refetch: fetch };
}

// Public function - no auth needed
export async function getPublicFormConfig(slug: string) {
  const { data, error } = await supabase
    .from('enrollment_form_config' as any)
    .select('*')
    .eq('school_slug', slug)
    .eq('is_open', true)
    .maybeSingle();
  return { config: (data as unknown as EnrollmentFormConfig) || null, error };
}

export async function submitPublicEnrollment(formConfigId: string, ownerUserId: string, studentData: Record<string, any>, documents: any[] = []) {
  const { error } = await supabase.from('enrollment_submissions' as any)
    .insert({
      form_config_id: formConfigId,
      owner_user_id: ownerUserId,
      student_data: studentData,
      documents,
      status: 'pending',
    } as any);
  return { error };
}
