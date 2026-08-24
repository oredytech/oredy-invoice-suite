import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { LegalSnapshot } from '@/lib/legalInfo';

export interface LegalHistoryEntry {
  id: string;
  snapshot: LegalSnapshot;
  createdAt: string;
}

const LOCAL_KEY = 'facelect_legal_history';

function readLocal(userId: string): LegalHistoryEntry[] {
  try {
    const raw = localStorage.getItem(`${LOCAL_KEY}_${userId}`);
    return raw ? (JSON.parse(raw) as LegalHistoryEntry[]) : [];
  } catch {
    return [];
  }
}

function writeLocal(userId: string, entries: LegalHistoryEntry[]) {
  try {
    localStorage.setItem(`${LOCAL_KEY}_${userId}`, JSON.stringify(entries.slice(0, 50)));
  } catch {
    /* quota — ignore */
  }
}

export function useLegalHistory() {
  const { user, isOnline } = useOfflineAuth();
  const [history, setHistory] = useState<LegalHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchHistory = useCallback(async () => {
    if (!user) {
      setHistory([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const local = readLocal(user.id);
    if (local.length) setHistory(local);

    if (isOnline && !user.isOffline) {
      const { data, error } = await (supabase.from('profile_legal_history' as any) as any)
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);
      if (!error && data) {
        const entries: LegalHistoryEntry[] = data.map((row: any) => ({
          id: row.id,
          snapshot: row.snapshot as LegalSnapshot,
          createdAt: row.created_at,
        }));
        setHistory(entries);
        writeLocal(user.id, entries);
      }
    }
    setLoading(false);
  }, [user, isOnline]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  /** Enregistre une nouvelle version des informations légales, retourne son id */
  const recordChange = useCallback(
    async (snapshot: LegalSnapshot): Promise<string | null> => {
      if (!user) return null;
      const id = crypto.randomUUID();
      const entry: LegalHistoryEntry = { id, snapshot, createdAt: new Date().toISOString() };

      if (isOnline && !user.isOffline) {
        const { error } = await (supabase.from('profile_legal_history' as any) as any).insert({
          id,
          user_id: user.id,
          snapshot,
        });
        if (error) console.error('legal history insert failed', error);
      }

      const next = [entry, ...history];
      setHistory(next);
      writeLocal(user.id, next);
      return id;
    },
    [user, isOnline, history]
  );

  return { history, loading, recordChange, refetch: fetchHistory, latest: history[0] || null };
}
