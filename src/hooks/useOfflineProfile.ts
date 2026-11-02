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
      const localProfile = await getProfileOffline(user.id);
      
      if (localProfile) {
        setProfile({
          id: user.id,
          userId: localProfile.userId,
          companyName: localProfile.companyName,
          companyEmail: localProfile.companyEmail,
          companyPhone: localProfile.companyPhone,
          companyWebsite: localProfile.companyWebsite,
          companyAddress: null,
          companyCity: null,
          companyCountry: null,
          companyPostalCode: null,
          sector: null,
          primaryCurrency: 'USD',
        });
      }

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
      await saveProfileOffline(updatedProfile);
      setProfile({
        id: profile?.id || user.id,
        userId: user.id,
        companyName: updatedProfile.companyName,
        companyEmail: updatedProfile.companyEmail,
        companyPhone: updatedProfile.companyPhone,
        companyWebsite: updatedProfile.companyWebsite,
        companyAddress: updates.companyAddress ?? profile?.companyAddress ?? null,
        companyCity: updates.companyCity ?? profile?.companyCity ?? null,
        companyCountry: updates.companyCountry ?? profile?.companyCountry ?? null,
        companyPostalCode: updates.companyPostalCode ?? profile?.companyPostalCode ?? null,
        sector: (updates as any).sector ?? profile?.sector ?? null,
        primaryCurrency: (updates as any).primaryCurrency ?? profile?.primaryCurrency ?? 'USD',
        shwaryMerchantId: (updates as any).shwaryMerchantId ?? profile?.shwaryMerchantId ?? null,
        shwaryMerchantKey: (updates as any).shwaryMerchantKey ?? profile?.shwaryMerchantKey ?? null,
        shwaryCountry: (updates as any).shwaryCountry ?? profile?.shwaryCountry ?? 'DRC',
        payoutPhone: (updates as any).payoutPhone ?? profile?.payoutPhone ?? null,
        legalForm: (updates as any).legalForm ?? profile?.legalForm ?? null,
        rccm: (updates as any).rccm ?? profile?.rccm ?? null,
        idNat: (updates as any).idNat ?? profile?.idNat ?? null,
        taxNumber: (updates as any).taxNumber ?? profile?.taxNumber ?? null,
        vatNumber: (updates as any).vatNumber ?? profile?.vatNumber ?? null,
        shareCapital: (updates as any).shareCapital ?? profile?.shareCapital ?? null,
        bankDetails: (updates as any).bankDetails ?? profile?.bankDetails ?? null,
        legalMentions: (updates as any).legalMentions ?? profile?.legalMentions ?? null,
        legalFieldsConfig: (updates as any).legalFieldsConfig ?? profile?.legalFieldsConfig ?? null,
      });

      if (isOnline && !user.isOffline) {
        try {
          const updateData: Record<string, any> = {
            user_id: user.id,
            company_name: updates.companyName ?? profile?.companyName,
            company_email: updates.companyEmail ?? profile?.companyEmail,
            company_phone: updates.companyPhone ?? profile?.companyPhone,
            company_website: updates.companyWebsite ?? profile?.companyWebsite,
            company_address: updates.companyAddress ?? profile?.companyAddress,
            company_city: updates.companyCity ?? profile?.companyCity,
            company_country: updates.companyCountry ?? profile?.companyCountry,
            company_postal_code: updates.companyPostalCode ?? profile?.companyPostalCode,
            updated_at: new Date().toISOString(),
          };

          const legalMap: Record<string, string> = {
            legalForm: 'legal_form',
            rccm: 'rccm',
            idNat: 'id_nat',
            taxNumber: 'tax_number',
            vatNumber: 'vat_number',
            shareCapital: 'share_capital',
            bankDetails: 'bank_details',
            legalMentions: 'legal_mentions',
            legalFieldsConfig: 'legal_fields_config',
          };
          Object.entries(legalMap).forEach(([key, col]) => {
            const val = (updates as any)[key];
            if (val !== undefined) updateData[col] = val;
          });
          
          if ((updates as any).sector !== undefined) {
            updateData.sector = (updates as any).sector;
          }
          if ((updates as any).primaryCurrency !== undefined) {
            updateData.primary_currency = (updates as any).primaryCurrency;
          }
          if ((updates as any).payoutPhone !== undefined) {
            updateData.payout_phone = (updates as any).payoutPhone;
          }
          if ((updates as any).shwaryMerchantId !== undefined) {
            updateData.shwary_merchant_id = (updates as any).shwaryMerchantId;
          }
          if ((updates as any).shwaryMerchantKey !== undefined) {
            updateData.shwary_merchant_key = (updates as any).shwaryMerchantKey;
          }
          if ((updates as any).shwaryCountry !== undefined) {
            updateData.shwary_country = (updates as any).shwaryCountry;
          }

          const { error } = await supabase
            .from('profiles')
            .upsert(updateData as any, { onConflict: 'user_id' });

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
