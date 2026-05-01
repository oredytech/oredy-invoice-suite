import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';

export interface Profile {
  id: string;
  userId: string;
  companyName: string | null;
  companyEmail: string | null;
  companyPhone: string | null;
  companyWebsite: string | null;
  companyAddress?: string | null;
  companyCity?: string | null;
  companyCountry?: string | null;
  companyPostalCode?: string | null;
}

export function useProfile() {
  const { user } = useOfflineAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = useCallback(async () => {
    if (!user) {
      setProfile(null);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (error && error.code !== 'PGRST116') {
        console.error('Error fetching profile:', error);
      }

      if (data) {
        setProfile({
          id: data.id,
          userId: data.user_id,
          companyName: data.company_name,
          companyEmail: data.company_email,
          companyPhone: data.company_phone,
          companyWebsite: data.company_website,
          companyAddress: data.company_address,
          companyCity: data.company_city,
          companyCountry: data.company_country,
          companyPostalCode: data.company_postal_code,
        });
      }
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const updateProfile = async (updates: Partial<Omit<Profile, 'id' | 'userId'>>) => {
    if (!user) return false;

    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          company_name: updates.companyName,
          company_email: updates.companyEmail,
          company_phone: updates.companyPhone,
          company_website: updates.companyWebsite,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', user.id);

      if (error) throw error;

      await fetchProfile();
      toast.success('Profil mis à jour avec succès');
      return true;
    } catch (err) {
      console.error('Error updating profile:', err);
      toast.error('Erreur lors de la mise à jour');
      return false;
    }
  };

  return { profile, loading, updateProfile, refetch: fetchProfile };
}
