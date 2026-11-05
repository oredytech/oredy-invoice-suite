import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CalendarClock, CheckCircle2, ExternalLink } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { countryByCode } from '@/lib/pawapayCountries';
import { toast } from 'sonner';

type Item = { title: string; link: string; date: string; end: string | null; status: string; summary: string };

const STATUS_FR: Record<string, string> = {
  Resolved: 'Résolu', Completed: 'Terminé', Monitoring: 'Surveillance', Identified: 'Identifié',
  Investigating: 'En analyse', Update: 'Mise à jour', 'In progress': 'En cours', Verifying: 'Vérification', Scheduled: 'Programmé',
};
const done = (s: string) => s === 'Resolved' || s === 'Completed';

/** pawaPay public incidents & maintenances (RSS), with alerts on new active incidents. */
export function PawapayIncidents({ country }: { country: string }) {
  const [items, setItems] = useState<Item[]>([]);
  const seen = useRef<Set<string>>(new Set(JSON.parse(localStorage.getItem('pawapay-incidents-seen') || '[]')));

  const load = async () => {
    if (!navigator.onLine) return;
    const { data } = await supabase.functions.invoke('pawapay-incidents', { body: {} });
    if (!data?.ok) return;
    const list: Item[] = data.items;
    setItems(list);
    for (const it of list) {
      if (!done(it.status) && !seen.current.has(it.link)) {
        if (seen.current.size) toast.warning(`Incident pawaPay : ${it.title}`, { description: 'Source : status.pawapay.io' });
        seen.current.add(it.link);
      }
    }
    localStorage.setItem('pawapay-incidents-seen', JSON.stringify([...seen.current].slice(-100)));
  };

  useEffect(() => { load(); const t = setInterval(load, 5 * 60_000); return () => clearInterval(t); }, []);

  const EN: Record<string, string> = { COD: 'drc', CMR: 'cameroon', RWA: 'rwanda', KEN: 'kenya', UGA: 'uganda', TZA: 'tanzania', ZMB: 'zambia', MWI: 'malawi', MOZ: 'mozambique', GHA: 'ghana', NGA: 'nigeria', SEN: 'senegal', CIV: 'ivory', BEN: 'benin', COG: 'congo-brazzaville', GAB: 'gabon', SLE: 'sierra leone', ETH: 'ethiopia', LSO: 'lesotho', BFA: 'burkina' };
  const cname = EN[country] || countryByCode(country)?.name?.toLowerCase() || '';
  const now = Date.now();
  const recent = items.filter((i) => !done(i.status) || now - new Date(i.date).getTime() < 3 * 86400_000);
  const sorted = [...recent].sort((a, b) => Number(!!cname && b.title.toLowerCase().includes(cname)) - Number(!!cname && a.title.toLowerCase().includes(cname)));

  return (
    <Card className="rounded-xl">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold flex items-center gap-2 text-sm"><AlertTriangle className="h-4 w-4" /> Incidents & maintenances</h3>
          <a href="https://status.pawapay.io" target="_blank" rel="noreferrer" className="text-xs text-muted-foreground inline-flex items-center gap-1 hover:underline">
            Source : status.pawapay.io <ExternalLink className="h-3 w-3" />
          </a>
        </div>
        {sorted.length === 0 ? (
          <p className="text-sm text-muted-foreground flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-primary" /> Aucun incident récent signalé.</p>
        ) : (
          <ul className="space-y-2 max-h-72 overflow-y-auto">
            {sorted.slice(0, 8).map((i) => {
              const scheduled = !!i.end && new Date(i.date).getTime() > now;
              const mine = !!cname && i.title.toLowerCase().includes(cname);
              return (
                <li key={i.link} className={`rounded-lg border p-2.5 text-sm ${mine ? 'border-destructive/50 bg-destructive/5' : ''}`}>
                  <div className="flex flex-wrap items-center gap-2">
                    {scheduled ? <CalendarClock className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
                    <a href={i.link} target="_blank" rel="noreferrer" className="font-medium hover:underline break-words min-w-0">{i.title}</a>
                    <Badge variant={done(i.status) ? 'secondary' : 'destructive'} className="text-[10px]">{STATUS_FR[i.status] || i.status || 'Info'}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {new Date(i.date).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}
                    {i.end && ` → ${new Date(i.end).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}`}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
