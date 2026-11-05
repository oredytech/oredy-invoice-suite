import { supabase } from '@/integrations/supabase/client';

export type Listing = {
  id: string; name: string; property_type: string; city: string | null; address: string | null;
  description: string | null; rent: number; currency: string; photos: string[]; bedrooms: number | null;
  available_from: string | null; landlord: string;
};

export const TYPE_LABELS: Record<string, string> = {
  apartment: 'Appartement', house: 'Maison', studio: 'Studio', room: 'Chambre', shop: 'Commerce', office: 'Bureau', land: 'Terrain', other: 'Autre',
};

export async function fetchListings(): Promise<Listing[]> {
  const { data, error } = await supabase.rpc('get_public_listings' as any);
  if (error) throw error;
  return ((data as any) || []) as Listing[];
}

export const APP_STATUS: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  pending: { label: 'En attente', variant: 'secondary' },
  accepted: { label: 'Acceptée', variant: 'default' },
  rejected: { label: 'Refusée', variant: 'destructive' },
  withdrawn: { label: 'Retirée', variant: 'outline' },
};
