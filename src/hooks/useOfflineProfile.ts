import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';
import {
  saveProfileOffline,
  getProfileOffline,
  addToSyncQueue,
  OfflineProfile,
} from '@/lib/offlineDatabase';

export interface Profile {
  id: string;
  userId: string;
  companyName: string | null;
  companyEmail: string | null;
  companyPhone: string | null;
  companyWebsite: string | null;
}

export function useOfflineProfile() {
  const { user, isOnline } = useOfflineAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchFromCloud = useCallback(async (): Promise<Profile | null> => {
    if (!user) return null;

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      if (data) {
        const profileData: Profile = {
          id: data.id,
          userId: data.user_id,
          companyName: data.company_name,
          companyEmail: data.company_email,
          companyPhone: data.company_phone,
          companyWebsite: data.company_website,
        };

        // Save to offline storage
        await saveProfileOffline({
          userId: data.user_id,
          companyName: data.company_name,
          companyEmail: data.company_email,
          companyPhone: data.company_phone,
          companyWebsite: data.company_website,
          updatedAt: Date.now(),
        });

        return profileData;
      }

      return null;
    } catch (error) {
      console.error('Error fetching profile from cloud:', error);
      throw error;
    }
  }, [user]);

  const fetchProfile = useCallback(async () => {
    if (!user) {
      setProfile(null);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      // Always try local first
      const localProfile = await getProfileOffline(user.id);
      
      if (localProfile) {
        setProfile({
          id: user.id,
          userId: localProfile.userId,
          companyName: localProfile.companyName,
          companyEmail: localProfile.companyEmail,
          companyPhone: localProfile.companyPhone,
          companyWebsite: localProfile.companyWebsite,
        });
      }

      // If online, sync with cloud
      if (isOnline && !user.isOffline) {
        try {
          const cloudProfile = await fetchFromCloud();
          if (cloudProfile) {
            setProfile(cloudProfile);
          }
        } catch (error) {
          console.log('Using local profile due to cloud error');
        }
      }
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  }, [user, isOnline, fetchFromCloud]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const updateProfile = async (updates: Partial<Omit<Profile, 'id' | 'userId'>>) => {
    if (!user) return false;

    const updatedProfile: OfflineProfile = {
      userId: user.id,
      companyName: updates.companyName ?? profile?.companyName ?? null,
      companyEmail: updates.companyEmail ?? profile?.companyEmail ?? null,
      companyPhone: updates.companyPhone ?? profile?.companyPhone ?? null,
      companyWebsite: updates.companyWebsite ?? profile?.companyWebsite ?? null,
      updatedAt: Date.now(),
    };

    try {
      // Save locally first
      await saveProfileOffline(updatedProfile);
      setProfile({
        id: profile?.id || user.id,
        userId: user.id,
        companyName: updatedProfile.companyName,
        companyEmail: updatedProfile.companyEmail,
        companyPhone: updatedProfile.companyPhone,
        companyWebsite: updatedProfile.companyWebsite,
      });

      // If online, update cloud
      if (isOnline && !user.isOffline) {
        try {
          const { error } = await supabase
            .from('profiles')
            .upsert({
              user_id: user.id,
              company_name: updates.companyName,
              company_email: updates.companyEmail,
              company_phone: updates.companyPhone,
              company_website: updates.companyWebsite,
              updated_at: new Date().toISOString(),
            });

          if (error) throw error;
        } catch (cloudError) {
          console.error('Cloud update failed, queued for sync:', cloudError);
          await addToSyncQueue('profile', 'update', updatedProfile);
        }
      } else {
        await addToSyncQueue('profile', 'update', updatedProfile);
      }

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