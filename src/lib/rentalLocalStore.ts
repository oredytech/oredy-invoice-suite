import { getMetadata, saveRentalLocally, mergeRentalRemoteLocally } from '@/lib/offlineDatabase';
import { supabase } from '@/integrations/supabase/client';
import { networkSignal } from '@/lib/localFirst';
import type { SupabaseClient } from '@supabase/supabase-js';

export type RentalTable = 'properties' | 'leases' | 'rent_payments' | 'property_inspections' | 'rental_applications';
export type RentalRow = Record<string, any>;
const key = (userId: string, table: RentalTable) => `rental:${userId}:${table}`;
const rentalClient: SupabaseClient = supabase;
export async function readRentalRows(userId: string, table: RentalTable): Promise<RentalRow[]> {
  return (await getMetadata(key(userId, table))) || [];
}
export async function refreshRentalRows(userId: string, table: RentalTable) {
  const { data, error } = await rentalClient.from(table).select('*')
    .eq(table === 'rental_applications' ? 'owner_id' : 'user_id', userId).abortSignal(networkSignal());
  if (error) throw error;
  await mergeRentalRemoteLocally(key(userId, table), userId, table, data || []);
}
export async function writeRentalRow(userId: string, table: RentalTable, payload: RentalRow, remove = false) {
  const id = payload.id || crypto.randomUUID();
  const row = { ...payload, id, updated_at: new Date().toISOString(), created_at: payload.created_at || new Date().toISOString() };
  await saveRentalLocally(key(userId, table), { id, userId, table, row }, remove ? 'delete' : 'update');
  return row;
}