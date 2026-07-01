import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';

export interface MonthlyGoal {
  id?: string;
  year: number;
  month: number;
  revenue_target: number;
  profit_target: number;
  currency: string;
}

export function useMonthlyGoal() {
  const { user } = useOfflineAuth();
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const [goal, setGoal] = useState<MonthlyGoal | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user?.id || user?.isOffline) {
      setLoading(false);
      const raw = localStorage.getItem('facelect_monthly_goal');
      if (raw) setGoal(JSON.parse(raw));
      return;
    }
    const { data } = await (supabase.from('monthly_goals' as any) as any)
      .select('*')
      .eq('user_id', user.id)
      .eq('year', year)
      .eq('month', month)
      .maybeSingle();
    setGoal(data ?? { year, month, revenue_target: 0, profit_target: 0, currency: 'USD' });
    setLoading(false);
  }, [user?.id, user?.isOffline, year, month]);

  useEffect(() => { load(); }, [load]);

  const save = async (revenue_target: number, profit_target: number, currency: string) => {
    const payload: MonthlyGoal = { year, month, revenue_target, profit_target, currency };
    localStorage.setItem('facelect_monthly_goal', JSON.stringify(payload));
    setGoal(payload);
    if (user?.id && !user?.isOffline) {
      await (supabase.from('monthly_goals' as any) as any).upsert({
        ...payload,
        user_id: user.id,
      }, { onConflict: 'user_id,year,month' });
    }
  };

  return { goal, loading, save, reload: load };
}