import { useEffect, useRef, useState } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { countryByCode } from '@/lib/pawapayCountries';
import { toast } from 'sonner';

type Net = { country: string; provider: string; deposit: string | null; payout: string | null; depositEnabled: boolean | null; payoutEnabled: boolean | null };

const NAMES: Record<string, string> = { VODACOM_MPESA: 'Vodacom M-Pesa', AIRTEL: 'Airtel', ORANGE: 'Orange', MTN_MOMO: 'MTN MoMo', MPESA: 'M-Pesa' };
const name = (p: string) => { const b = p.split('_').slice(0, -1).join('_'); return NAMES[b] || b.replace(/_/g, ' ') || p; };
const tone = (s: string | null) => s === 'OPERATIONAL' ? 'bg-primary' : s === 'DELAYED' ? 'bg-amber-500' : 'bg-destructive';
const word = (s: string | null) => s === 'OPERATIONAL' ? 'Fonctionne' : s === 'DELAYED' ? 'Lent' : s ? 'En panne' : '—';
const worst = (n: Net) => [n.deposit, n.payout].includes('CLOSED') ? 'CLOSED' : [n.deposit, n.payout].includes('DELAYED') ? 'DELAYED' : 'OPERATIONAL';

/** Live Mobile Money network status with alerts when a network changes state. */
export function NetworkStatus({ country }: { country: string }) {
  const [nets, setNets] = useState<Net[]>([]);
  const [loading, setLoading] = useState(false);
  const [at, setAt] = useState<string>('');
  const prev = useRef<Record<string, string>>(JSON.parse(localStorage.getItem('mmo-status') || '{}'));

  const load = async () => {
    if (!navigator.onLine) return;
    setLoading(true);
    const { data } = await supabase.functions.invoke('pawapay-availability', { body: {} });
    setLoading(false);
    if (!data?.ok) return;
    const list: Net[] = data.networks;
    const next: Record<string, string> = {};
    for (const n of list) {
      const k = `${n.country}:${n.provider}`; const s = worst(n); next[k] = s;
      const old = prev.current[k];
      if (old && old !== s) {
        const label = `${countryByCode(n.country)?.flag || ''} ${name(n.provider)}`;
        if (s === 'OPERATIONAL') toast.success(`${label} fonctionne de nouveau`);
        else toast.warning(`Alerte réseau : ${label} est ${s === 'DELAYED' ? 'lent' : 'en panne'}`);
      }
    }
    prev.current = next; localStorage.setItem('mmo-status', JSON.stringify(next));
    setNets(list); setAt(data.checkedAt);
  };
  useEffect(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t); }, []);

  const shown = nets.filter((n) => n.country === country);
  const down = nets.filter((n) => worst(n) !== 'OPERATIONAL').length;

  return (
    <Card className="rounded-xl">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold flex items-center gap-2 min-w-0"><Activity className="w-4 h-4 text-primary shrink-0" /> <span className="truncate">État des réseaux {countryByCode(country)?.flag}</span></h2>
          <Button size="icon" variant="ghost" onClick={load} disabled={loading} aria-label="Actualiser"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /></Button>
        </div>
        {shown.length === 0 && <p className="text-sm text-muted-foreground">{loading ? 'Vérification…' : 'Aucune information pour ce pays.'}</p>}
        <ul className="space-y-2">
          {shown.map((n) => (
            <li key={n.provider} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm">
              <span className="font-medium">{name(n.provider)}</span>
              <span className="flex gap-3 shrink-0 text-xs">
                <span className="flex items-center gap-1"><span className={`w-2 h-2 rounded-full ${tone(n.deposit)}`} />Payer : {word(n.deposit)}</span>
                <span className="flex items-center gap-1"><span className={`w-2 h-2 rounded-full ${n.payoutEnabled === false ? 'bg-muted-foreground' : tone(n.payout)}`} />Recevoir : {n.payoutEnabled === false ? 'Non ouvert' : word(n.payout)}</span>
              </span>
            </li>
          ))}
        </ul>
        {at && <p className="text-xs text-muted-foreground">Vérifié à {new Date(at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} · {down ? `${down} réseau(x) perturbé(s) dans le monde` : 'Tous les réseaux fonctionnent'}</p>}
      </CardContent>
    </Card>
  );
}
