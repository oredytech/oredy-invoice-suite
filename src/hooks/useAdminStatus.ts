import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';

/** Admin role, suspension state, and a "last seen" heartbeat (every 2 min) for the signed-in user. */
export function useAdminStatus() {
  const { user } = useOfflineAuth();
  const [isAdmin, setIsAdmin] = useState(false);
  const [suspended, setSuspended] = useState<{ reason: string | null } | null>(null);

  useEffect(() => {
    if (!user?.id || !navigator.onLine) return;
    let alive = true;
    const check = async () => {
      const [{ data: roles }, { data: prof }] = await Promise.all([
        supabase.from('user_roles').select('role').eq('user_id', user.id),
        supabase.from('profiles').select('is_suspended, suspended_reason').eq('user_id', user.id).maybeSingle(),
      ]);
      if (!alive) return;
      setIsAdmin(!!roles?.some((r) => r.role === 'admin'));
      setSuspended(prof?.is_suspended ? { reason: prof.suspended_reason } : null);
      supabase.rpc('touch_last_seen').then(() => {});
    };
    check();
    const t = setInterval(check, 120000);
    return () => { alive = false; clearInterval(t); };
  }, [user?.id]);

  return { isAdmin, suspended };
}
