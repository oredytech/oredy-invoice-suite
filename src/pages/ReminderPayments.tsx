import { useEffect, useMemo, useState } from 'react';
import { BadgeCheck } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PAYMENT_CATEGORIES, filterReminderPayments, reminderPaymentCategory, reminderPaymentTotals, type ReminderPayment, type PaymentCategory } from '@/lib/reminderPayments';

/** All completed payment links belonging to the signed-in user. */
export default function ReminderPayments() {
  const { user } = useOfflineAuth();
  const [rows, setRows] = useState<ReminderPayment[]>([]);
  const [category, setCategory] = useState<PaymentCategory>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    setRows([]); setError(''); setLoading(true);
    if (!user) { setLoading(false); return; }
    let cancelled = false;
    supabase.from('payment_requests').select('id,amount,currency,completed_at,created_at,description,recipient_name,client_phone,reference,invoice_id,debt_id')
      .eq('user_id', user.id).eq('status', 'completed').order('completed_at', { ascending: false, nullsFirst: false })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) setError('Impossible de charger les paiements. Vérifiez votre connexion.');
        setRows(data || []); setLoading(false);
      });
    return () => { cancelled = true; };
  }, [user?.id]);
  const visibleRows = useMemo(() => filterReminderPayments(rows, category), [rows, category]);
  const totals = useMemo(() => reminderPaymentTotals(visibleRows), [visibleRows]);
  const fmt = (n: number, c: string) => `${n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} ${c}`;
  return (
    <div className="space-y-4 max-w-3xl">
      <h1 className="text-2xl font-bold flex items-center gap-2"><BadgeCheck className="w-6 h-6 shrink-0 text-primary" />Paiements des rappels</h1>
      <div className="space-y-2 max-w-xs">
        <Label htmlFor="payment-category">Catégorie</Label>
        <Select value={category} onValueChange={value => setCategory(value as PaymentCategory)}>
          <SelectTrigger id="payment-category"><SelectValue /></SelectTrigger>
          <SelectContent>{PAYMENT_CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {totals.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {totals.map(([c, v]) => <div key={c} className="rounded-xl border bg-card px-4 py-2"><p className="text-xs text-muted-foreground">Total reçu ({c})</p><p className="font-bold">{fmt(v, c)}</p></div>)}
        </div>
      )}
      {loading ? <p className="text-sm text-muted-foreground">Chargement…</p>
        : error ? <p className="text-sm text-destructive">{error}</p>
        : !visibleRows.length ? <p className="text-sm text-muted-foreground rounded-xl border p-6 text-center">{category === 'all' ? "Aucun paiement reçu pour l'instant." : 'Aucun paiement reçu dans cette catégorie.'}</p>
        : <ul className="space-y-2">
            {visibleRows.map((r) => (
              <li key={r.id} className="rounded-xl border bg-card p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1 basis-48 space-y-1">
                  <Badge variant="secondary">{PAYMENT_CATEGORIES.find(c => c.value === reminderPaymentCategory(r))?.label}</Badge>
                  <p className="font-medium text-sm break-words">{r.description || r.reference || 'Règlement'}</p>
                  {r.recipient_name && <p className="text-sm break-words">{r.recipient_name}</p>}
                  <p className="text-xs text-muted-foreground">{new Date(r.completed_at || r.created_at).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}{r.client_phone ? ` · ${r.client_phone}` : ''}</p>
                </div>
                <p className="font-bold text-sm max-w-full break-words">{fmt(Number(r.amount), r.currency)}</p>
              </li>
            ))}
          </ul>}
    </div>
  );
}
