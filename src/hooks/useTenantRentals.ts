import { useCallback, useEffect, useState } from 'react';
import { openDB } from 'idb';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import type { TenantRental } from '@/lib/tenantRentals';
import { BACKGROUND_SYNC_DELAY } from '@/lib/backgroundSync';
import { loadLocalFirst, networkSignal } from '@/lib/localFirst';
import { rentalSharePayload } from '@/lib/rentalSharing';
const database = () => openDB('facelect-tenant-rentals', 1, { upgrade(db) { db.createObjectStore('rentals', { keyPath: 'id' }); } });
type Stored = TenantRental & { pending?: boolean; pendingAt?: number };
export function useTenantRentals() {
  const { user, isOnline } = useOfflineAuth();
  const [rentals, setRentals] = useState<TenantRental[]>([]);
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    if (!user) { setRentals([]); setLoading(false); return; }
    const db = await database();
    const read = async (): Promise<Stored[]> => (await db.getAll('rentals')).filter((row: Stored) => row.user_id === user.id);
    await loadLocalFirst({ key: `${user.id}:tenant-rentals`, readLocal: read, publish: setRentals, ready: () => setLoading(false),
      refresh: isOnline && !user.isOffline ? async () => {
    const local = await read();
    for (const row of local.filter(row => row.pending && Date.now() - (row.pendingAt ?? 0) >= BACKGROUND_SYNC_DELAY)) {
      const { pending, pendingAt, ...payload } = row;
      const { error } = await supabase.from('tenant_rentals').upsert(payload as never).abortSignal(networkSignal());
      const current = await db.get('rentals', row.id) as Stored | undefined;
      if (!error && current?.pendingAt === pendingAt) await db.put('rentals', payload);
    }
    const { data, error } = await supabase.from('tenant_rentals').select('*').eq('user_id', user.id).abortSignal(networkSignal());
    if (error) throw error;
    for (const row of data || []) {
      const current: Stored | undefined = await db.get('rentals', row.id);
      if (!current?.pending) await db.put('rentals', row as unknown as TenantRental);
    }
      } : undefined,
    });
  }, [user?.id, user?.isOffline, isOnline]);
  useEffect(() => {
    const run = () => { void refresh().catch(() => {}); };
    run();
    const interval = window.setInterval(run, 30_000);
    return () => window.clearInterval(interval);
  }, [refresh]);
  const save = async (rental: TenantRental) => {
    if (!user || rental.user_id !== user.id) throw new Error('Non autorisé');
    const db = await database();
    await db.put('rentals', { ...rental, pending: true, pendingAt: Date.now() });
    setRentals((await db.getAll('rentals')).filter((row: Stored) => row.user_id === user.id));
  };
  const publishForSharing = async (rental: TenantRental) => {
    if (!user || user.isOffline || !isOnline || rental.user_id !== user.id) throw new Error('Connectez-vous à internet pour créer le lien.');
    const db = await database();
    const local = await db.get('rentals', rental.id) as Stored | undefined;
    const source = local || rental;
    if (source.user_id !== user.id) throw new Error('Non autorisé');
    const { error } = await supabase.from('tenant_rentals').upsert(rentalSharePayload(source)).abortSignal(networkSignal());
    if (error) throw error;
    const current = await db.get('rentals', rental.id) as Stored | undefined;
    if (current?.updated_at === source.updated_at && current?.pendingAt === source.pendingAt) await db.put('rentals', rentalSharePayload(source));
    return source;
  };
  return { rentals, loading, save, refresh, publishForSharing };
}
