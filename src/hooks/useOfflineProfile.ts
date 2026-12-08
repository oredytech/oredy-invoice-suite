import { loadLocalFirst, watchLocalCache, networkSignal } from '@/lib/localFirst';
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';
import {
  saveProfileOffline,
  getProfileOffline,
  addToSyncQueue, getSyncQueue,
  OfflineProfile,
} from '@/lib/offlineDatabase';

export interface Profile {
  id: string;
  userId: string;
  companyName: string | null;
  companyEmail: string | null;
  companyPhone: string | null;
  companyWebsite: string | null;
  companyAddress: string | null;
  companyCity: string | null;
  companyCountry: string | null;
  companyPostalCode: string | null;
  sector: string | null;
  primaryCurrency: string | null;
  shwaryMerchantId?: string | null;
  shwaryMerchantKey?: string | null;
  shwaryCountry?: string | null;
  payoutPhone?: string | null;
  legalForm?: string | null;
  rccm?: string | null;
  idNat?: string | null;
  taxNumber?: string | null;
  vatNumber?: string | null;
  shareCapital?: string | null;
  bankDetails?: string | null;
  legalMentions?: string | null;
  legalFieldsConfig?: any | null;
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
        .abortSignal(networkSignal()).single();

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
          companyAddress: data.company_address,
          companyCity: data.company_city,
          companyCountry: data.company_country,
          companyPostalCode: data.company_postal_code,
          sector: (data as any).sector || null,
          primaryCurrency: (data as any).primary_currency || 'USD',
          shwaryMerchantId: (data as any).shwary_merchant_id || null,
          shwaryMerchantKey: (data as any).shwary_merchant_key || null,
          shwaryCountry: (data as any).shwary_country || 'DRC',
          payoutPhone: (data as any).payout_phone || null,
          legalForm: (data as any).legal_form || null,
          rccm: (data as any).rccm || null,
          idNat: (data as any).id_nat || null,
          taxNumber: (data as any).tax_number || null,
          vatNumber: (data as any).vat_number || null,
          shareCapital: (data as any).share_capital || null,
          bankDetails: (data as any).bank_details || null,
          legalMentions: (data as any).legal_mentions || null,
          legalFieldsConfig: (data as any).legal_fields_config || null,
        };

        const pending = (await getSyncQueue()).filter(q => q.type === 'profile' && q.data.userId === user.id);
        const result = pending.reduce((p, q) => ({ ...p, ...q.data }), profileData);
        await saveProfileOffline({ ...result, updatedAt: Date.now() });


        return result;
      }

      return null;
    } catch (error) {
      console.error('Error fetching profile from cloud:', error);
      throw error;
    }
  }, [user?.id]);

  const fetchProfile = useCallback(async () => {
    if (!user?.id) { setProfile(null); setLoading(false); return; }
    try {
      await loadLocalFirst({
        key: `${user.id}:profile`,
        readLocal: async () => {
          const local = await getProfileOffline(user.id);
          return local ? { ...local, id: user.id, userId: user.id, companyAddress: local.companyAddress ?? null, companyCity: local.companyCity ?? null, companyCountry: local.companyCountry ?? null, companyPostalCode: local.companyPostalCode ?? null, sector: local.sector ?? null, primaryCurrency: local.primaryCurrency ?? 'USD' } : null;
        },
        publish: setProfile,
        ready: () => setLoading(false),
        refresh: isOnline && !user.isOffline ? fetchFromCloud : undefined,
      });
    } catch (error) { console.error('Local profile read failed:', error); }
  }, [user?.id, user?.isOffline, isOnline, fetchFromCloud]);

  useEffect(() => {
    void fetchProfile();
    if (!user) return;
    return watchLocalCache(`${user.id}:profile`, async () => getProfileOffline(user.id), setProfile);
  }, [fetchProfile]);

  const updateProfile = async (updates: Partial<Omit<Profile, 'id' | 'userId'>>) => {
    if (!user) return false;

    const updatedProfile = {
      ...profile, ...updates, id: profile?.id || user.id, userId: user.id,
      companyName: updates.companyName !== undefined ? updates.companyName : profile?.companyName ?? null,
      companyEmail: updates.companyEmail !== undefined ? updates.companyEmail : profile?.companyEmail ?? null,
      companyPhone: updates.companyPhone !== undefined ? updates.companyPhone : profile?.companyPhone ?? null,
      companyWebsite: updates.companyWebsite !== undefined ? updates.companyWebsite : profile?.companyWebsite ?? null,
      companyAddress: updates.companyAddress !== undefined ? updates.companyAddress : profile?.companyAddress ?? null,
      companyCity: updates.companyCity !== undefined ? updates.companyCity : profile?.companyCity ?? null,
      companyCountry: updates.companyCountry !== undefined ? updates.companyCountry : profile?.companyCountry ?? null,
      companyPostalCode: updates.companyPostalCode !== undefined ? updates.companyPostalCode : profile?.companyPostalCode ?? null,
      sector: updates.sector !== undefined ? updates.sector : profile?.sector ?? null,
      primaryCurrency: updates.primaryCurrency !== undefined ? updates.primaryCurrency : profile?.primaryCurrency ?? 'USD',
      updatedAt: Date.now(),
    };
    try {
      await saveProfileOffline(updatedProfile);
      await addToSyncQueue('profile', 'update', updatedProfile);
      setProfile(updatedProfile);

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
