import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import type { UsageMode } from '@/config/usageModes';

const key = (uid: string) => `usage-modes:${uid}`;
const EVT = 'usage-modes-changed';

/** Features the user chose to use (cached per user for offline). null = all. */
export function useUsageModes() {
  const { user } = useOfflineAuth();
  const read = () => (user ? (JSON.parse(localStorage.getItem(key(user.id)) || 'null') as UsageMode[] | null) : null);
  const [modes, setModes] = useState<UsageMode[] | null>(read);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!user) return;
    setModes(read());
    const onChange = () => setModes(read());
    window.addEventListener(EVT, onChange);
    (async () => {
      if (navigator.onLine) {
        const { data } = await supabase.from('profiles').select('usage_modes').eq('user_id', user.id).maybeSingle();
        let m = (data?.usage_modes as UsageMode[] | null) ?? null;
        const pending = localStorage.getItem('pending-usage-modes');
        if (!m && pending) {
          m = JSON.parse(pending);
          await supabase.from('profiles').update({ usage_modes: m }).eq('user_id', user.id);
        }
        localStorage.removeItem('pending-usage-modes');
        localStorage.setItem(key(user.id), JSON.stringify(m));
        setModes(m);
      }
      setReady(true);
    })();
    return () => window.removeEventListener(EVT, onChange);
  }, [user?.id]);

  const save = useCallback(async (m: UsageMode[]) => {
    if (!user) return;
    localStorage.setItem(key(user.id), JSON.stringify(m));
    window.dispatchEvent(new Event(EVT));
    await supabase.from('profiles').update({ usage_modes: m }).eq('user_id', user.id);
  }, [user?.id]);

  return { modes, ready, save };
}
