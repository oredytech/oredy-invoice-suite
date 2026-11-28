import { useEffect, useMemo, useState } from 'react';
import { BadgeCheck } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';

type Row = { id: string; amount: number; currency: string; completed_at: string | null; created_at: string; description: string | null; recipient_name: string | null; client_phone: string | null; reference: string | null };

/** Payments completed on subscription renewal reminder links (reference ABO-…). */
export default function ReminderPayments() {
  const { user } = useOfflineAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!user) return;
    supabase.from('payment_requests').select('id,amount,currency,completed_at,created_at,description,recipient_name,client_phone,reference')
      .eq('user_id', user.id).eq('status', 'completed').like('reference', 'ABO-%').order('completed_at', { ascending: false })
      .then(({ data, error }) => { if (error) setError('Impossible de charger les paiements. Vérifiez votre connexion.'); setRows((data as Row[]) || []); setLoading(false); });
  }, [user?.id]);
  const totals = useMemo(() => {
    const t: Record<string, number> = {};
    rows.forEach((r) => { t[r.currency] = (t[r.currency] || 0) + Number(r.amount); });
    return Object.entries(t);
  }, [rows]);
  const fmt = (n: number, c: string) => `${n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} ${c}`;
  return (
    <div className="space-y-4 max-w-3xl">
      <h1 className="text-2xl font-bold flex items-center gap-2"><BadgeCheck className="w-6 h-6 text-primary" />Paiements des rappels</h1>
      <p className="text-sm text-muted-foreground">Paiements reçus via les liens envoyés dans les rappels d'échéance d'abonnement.</p>
      {totals.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {totals.map(([c, v]) => <div key={c} className="rounded-xl border bg-card px-4 py-2"><p className="text-xs text-muted-foreground">Total reçu ({c})</p><p className="font-bold">{fmt(v, c)}</p></div>)}
        </div>
      )}
      {loading ? <p className="text-sm text-muted-foreground">Chargement…</p>
        : error ? <p className="text-sm text-destructive">{error}</p>
        : !rows.length ? <p className="text-sm text-muted-foreground rounded-xl border p-6 text-center">Aucun paiement reçu pour l'instant.</p>
        : <ul className="space-y-2">
            {rows.map((r) => (
              <li key={r.id} className="rounded-xl border bg-card p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-sm truncate">{r.description || 'Renouvellement'}</p>
                  <p className="text-xs text-muted-foreground">{new Date(r.completed_at || r.created_at).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}{r.client_phone ? ` · ${r.client_phone}` : ''}</p>
                </div>
                <p className="font-bold text-sm shrink-0">{fmt(Number(r.amount), r.currency)}</p>
              </li>
            ))}
          </ul>}
    </div>
  );
}
