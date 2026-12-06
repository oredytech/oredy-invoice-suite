import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { countryOfPhone } from '@/lib/pawapayCountries';

type Tr = { id: string; recipient_phone: string; recipient_name: string | null; amount: number; currency: string; payout_amount: number | null; payout_currency: string | null; status: string; created_at: string };
const fmt = (n: number, c: string) => `${n.toLocaleString('fr-FR', { maximumFractionDigits: c === 'USD' ? 2 : 0 })} ${c}`;
const label: Record<string, string> = { completed: 'Envoyé', failed: 'Échoué', refunded: 'Remboursé', sending: "En cours d'envoi" };

export default function TransfersReport({ from, to }: { from?: Date; to?: Date }) {
  const [list, setList] = useState<Tr[]>([]);
  useEffect(() => {
    supabase.from('money_transfers').select('*').order('created_at', { ascending: false }).limit(1000)
      .then(({ data }) => setList((data as Tr[]) || []));
  }, []);

  const rows = useMemo(() => list.filter((t) => {
    const d = new Date(t.created_at);
    return (!from || d >= from) && (!to || d <= to);
  }), [list, from, to]);

  const sentByCur = useMemo(() => {
    const m: Record<string, number> = {};
    rows.filter((t) => t.status === 'completed').forEach((t) => { m[t.currency] = (m[t.currency] || 0) + Number(t.amount); });
    return m;
  }, [rows]);
  const count = (s: string) => rows.filter((t) => t.status === s).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4">
        {[['Transferts', rows.length], ['Envoyés', count('completed')], ['Échoués', count('failed')], ['Remboursés', count('refunded')]].map(([k, v]) => (
          <Card key={k as string} className="min-w-0 rounded-xl"><CardContent className="p-3 sm:p-4"><p className="text-xs text-muted-foreground">{k}</p><p className="text-xl font-bold sm:text-2xl">{v}</p></CardContent></Card>
        ))}
      </div>
      <Card className="rounded-xl">
        <CardHeader><CardTitle className="text-base">Montant envoyé</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          {Object.keys(sentByCur).length === 0 ? <p className="text-sm text-muted-foreground">Aucun transfert réussi sur la période.</p>
            : Object.entries(sentByCur).map(([c, v]) => <span key={c} className="text-xl font-bold break-all">{fmt(v, c)}</span>)}
        </CardContent>
      </Card>
      <Card className="rounded-xl">
        <CardHeader><CardTitle className="text-base">Détail des transferts</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {rows.length === 0 && <p className="text-sm text-muted-foreground">Aucun transfert.</p>}
          {rows.map((t) => {
            const c = countryOfPhone(t.recipient_phone);
            return (
              <div key={t.id} className="flex min-w-0 flex-col gap-2 rounded-xl border p-3 text-sm min-[430px]:flex-row min-[430px]:items-center min-[430px]:justify-between">
                <div className="min-w-0">
                  <div className="break-words font-medium">{c?.flag} {t.recipient_name || `+${t.recipient_phone}`}</div>
                  <div className="break-words text-xs leading-relaxed text-muted-foreground">{new Date(t.created_at).toLocaleString('fr-FR')} · {c?.name || '—'} · {label[t.status] || 'En attente'}</div>
                </div>
                <div className="min-w-0 break-words text-left [overflow-wrap:anywhere] min-[430px]:text-right">
                  <div className="font-bold">{fmt(Number(t.amount), t.currency)}</div>
                  {t.payout_currency && t.payout_currency !== t.currency && t.payout_amount != null && <div className="text-xs text-muted-foreground">→ {fmt(Number(t.payout_amount), t.payout_currency)}</div>}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
