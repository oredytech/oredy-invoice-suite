import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';
import type { FixedCharge } from '@/lib/fixedCharges';
import { addToSyncQueue, getSyncQueue } from '@/lib/offlineDatabase';
import { loadLocalFirst, watchLocalCache, networkSignal } from '@/lib/localFirst';

const fromRow = (r: any): FixedCharge => ({
  id: r.id,
  userId: r.user_id,
  name: r.name,
  category: r.category,
  amount: Number(r.amount) || 0,
  currency: r.currency,
  dueDay: r.due_day,
  startMonth: r.start_month,
  endMonth: r.end_month,
  isActive: r.is_active,
  notes: r.notes,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const toRow = (c: FixedCharge) => ({
  id: c.id, user_id: c.userId, name: c.name, category: c.category, amount: c.amount, currency: c.currency,
  due_day: c.dueDay, start_month: c.startMonth, end_month: c.endMonth, is_active: c.isActive, notes: c.notes,
});

type Pending = { op: 'upsert'; charge: FixedCharge } | { op: 'delete'; id: string };

/** Monthly fixed charges: cached per user, changes made offline are replayed on the next online load. */
export function useFixedCharges() {
  const { user, isOnline } = useOfflineAuth();
  const key = user ? `facelect_fixed_charges_${user.id}` : '';
  const pendingKey = user ? `facelect_fixed_charges_pending_${user.id}` : '';
  const read = <T,>(k: string, fallback: T): T => { if (!k) return fallback; try { return JSON.parse(localStorage.getItem(k) || '') as T; } catch { return fallback; } };
  const [charges, setCharges] = useState<FixedCharge[]>(() => read(key, []));
  const [loading, setLoading] = useState(true);

  const store = useCallback((list: FixedCharge[]) => {
    setCharges(list);
    if (key) { try { localStorage.setItem(key, JSON.stringify(list)); } catch { /* quota */ } }
  }, [key]);
  const queue = (p: Pending) => { const list = read<Pending[]>(pendingKey, []); list.push(p); localStorage.setItem(pendingKey, JSON.stringify(list)); };

  const online = isOnline && !user?.isOffline;

  const fetchCharges = useCallback(async () => {
    if (!user) { setCharges([]); setLoading(false); return; }
    await loadLocalFirst({ key: `${user.id}:fixed-charges`,
      readLocal: async () => read<FixedCharge[]>(key, []), publish: setCharges, ready: () => setLoading(false),
      refresh: online ? async () => {
      const pending = read<Pending[]>(pendingKey, []);
      for (const p of pending) {
        await addToSyncQueue('fixed_charge', p.op === 'upsert' ? 'update' : 'delete', p.op === 'upsert' ? p.charge : { id: p.id, userId: user.id });
      }
      localStorage.removeItem(pendingKey);
      const { data, error } = await supabase.from('recurring_expenses').select('*').eq('user_id', user.id).order('name').abortSignal(networkSignal());
      if (error) throw error;
      const merged = new Map((data || []).map(row => { const charge = fromRow(row); return [charge.id, charge] as const; }));
      for (const p of (await getSyncQueue()).filter(q => q.type === 'fixed_charge' && q.data.userId === user.id)) {
        if (p.action === 'delete') merged.delete(p.data.id);
        else merged.set(p.data.id, p.data);
      }
      store([...merged.values()]);
      } : undefined,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, online, key, pendingKey, store]);

  useEffect(() => {
    void fetchCharges();
    if (!user) return;
    return watchLocalCache(`${user.id}:fixed-charges`, async () => read<FixedCharge[]>(key, []), setCharges);
  }, [fetchCharges]);

  const saveCharge = async (input: Omit<FixedCharge, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
    if (!user) return null;
    const now = new Date().toISOString();
    const existing = input.id ? charges.find(c => c.id === input.id) : undefined;
    const charge: FixedCharge = { ...existing, ...input, id: input.id || crypto.randomUUID(), userId: user.id, createdAt: existing?.createdAt || now, updatedAt: now } as FixedCharge;
    store(existing ? charges.map(c => c.id === charge.id ? charge : c) : [...charges, charge].sort((a, b) => a.name.localeCompare(b.name)));
    await addToSyncQueue('fixed_charge', 'update', charge);
    toast.success(existing ? 'Charge mise à jour' : 'Charge fixe ajoutée');
    return charge;
  };

  const deleteCharge = async (id: string) => {
    store(charges.filter(c => c.id !== id));
    if (!user) return;
    await addToSyncQueue('fixed_charge', 'delete', { id, userId: user.id });
    toast.success('Charge supprimée');
  };

  return { charges, loading, saveCharge, deleteCharge, refetch: fetchCharges };
}
