import { useEffect, useState } from 'react';
import { Send, Loader2, CheckCircle2, XCircle, Clock } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineProfile } from '@/hooks/useOfflineProfile';
import { computeFees } from '@/lib/pawapayFees';
import { toast } from 'sonner';
import { PAWAPAY_COUNTRIES, countryByCode, fullPhone } from '@/lib/pawapayCountries';
import { NetworkStatus } from '@/components/transfer/NetworkStatus';
import { PawapayIncidents } from '@/components/transfer/PawapayIncidents';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type Tr = { id: string; recipient_phone: string; recipient_name: string | null; amount: number; currency: string; payout_amount: number | null; payout_currency: string | null; status: string; failure_reason: string | null; created_at: string };

const fmt = (n: number, c: string) => `${n.toLocaleString('fr-FR', { maximumFractionDigits: c === 'USD' ? 2 : 0 })} ${c}`;

export default function Transfer() {
  const { profile } = useOfflineProfile();
  const [from, setFrom] = useState('');
  const [toLocal, setToLocal] = useState('');
  const [country, setCountry] = useState('COD');
  const dial = countryByCode(country)?.dial || '243';
  const to = toLocal.replace(/\D/g, '').length >= 6 ? fullPhone(dial, toLocal) : '';
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<'CDF' | 'USD'>('CDF');
  const [sending, setSending] = useState(false);
  const [list, setList] = useState<Tr[]>([]);

  useEffect(() => { if (!from && (profile as any)?.payoutPhone) setFrom((profile as any).payoutPhone); }, [profile]);

  const load = async () => {
    const { data } = await supabase.from('money_transfers').select('*').order('created_at', { ascending: false }).limit(20);
    setList((data as Tr[]) || []);
  };
  useEffect(() => { load(); const t = setInterval(load, 6000); return () => clearInterval(t); }, []);

  const n = Number(amount) || 0;
  const f = computeFees(n, currency);
  const [quote, setQuote] = useState<{ payoutAmount: number; payoutCurrency: string; error?: string } | null>(null);
  useEffect(() => {
    setQuote(null);
    if (from.length < 8 || to.length < 8 || n <= 0) return;
    const t = setTimeout(async () => {
      const { data } = await supabase.functions.invoke('pawapay-transfer', { body: { senderPhone: from, recipientPhone: to, amount: n, currency, preview: true } });
      if (data?.ok) setQuote({ payoutAmount: data.payoutAmount, payoutCurrency: data.payoutCurrency });
      else if (data?.error) setQuote({ payoutAmount: 0, payoutCurrency: '', error: data.error });
    }, 700);
    return () => clearTimeout(t);
  }, [from, to, n, currency]);

  const send = async () => {
    if (from.length < 8 || to.length < 8 || n <= 0) return toast.error('Remplissez les numéros et le montant');
    setSending(true);
    const { data, error } = await supabase.functions.invoke('pawapay-transfer', {
      body: { senderPhone: from, recipientPhone: to, amount: n, currency },
    });
    setSending(false);
    if (error || !data?.ok) return toast.error(data?.error || "L'envoi a échoué");
    toast.success('Confirmez le paiement sur votre téléphone');
    setToLocal(''); setAmount(''); load();
  };

  const icon = (s: string) => s === 'completed' ? <CheckCircle2 className="w-4 h-4 text-primary" />
    : s === 'refunded' ? <CheckCircle2 className="w-4 h-4 text-muted-foreground" /> : s === 'failed' ? <XCircle className="w-4 h-4 text-destructive" /> : <Clock className="w-4 h-4 text-muted-foreground" />;
  const label = (s: string) => s === 'completed' ? 'Envoyé' : s === 'refunded' ? 'Remboursé' : s === 'failed' ? 'Échoué' : s === 'sending' ? 'En cours d\'envoi' : 'En attente de votre confirmation';

  return (
    <div className="max-w-md mx-auto space-y-5 p-4">
      <h1 className="text-2xl font-bold flex items-center gap-2"><Send className="w-6 h-6 text-primary" /> Transfert d'argent</h1>
      <div className="space-y-2">
        {[
          { label: 'État des réseaux Mobile Money', node: <NetworkStatus country={country} /> },
          { label: 'Incidents & maintenances pawaPay', node: <PawapayIncidents country={country} /> },
        ].map((s) => (
          <details key={s.label} className="group rounded-xl border bg-card">
            <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-medium">
              {s.label}
              <span className="text-muted-foreground transition-transform group-open:rotate-180">▾</span>
            </summary>
            <div className="px-2 pb-2">{s.node}</div>
          </details>
        ))}
      </div>

      <Card className="rounded-xl">
        <CardContent className="p-5 space-y-4">
          <div className="space-y-1">
            <label className="text-sm text-muted-foreground">Envoyer à</label>
            <Select value={country} onValueChange={setCountry}>
              <SelectTrigger className="h-12 rounded-xl"><SelectValue /></SelectTrigger>
              <SelectContent className="max-h-72">
                {PAWAPAY_COUNTRIES.map((c) => (
                  <SelectItem key={c.code} value={c.code}>{c.flag} {c.name} (+{c.dial})</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex gap-2">
              <div className="h-12 px-3 rounded-xl border flex items-center font-semibold shrink-0">{countryByCode(country)?.flag} +{dial}</div>
              <Input value={toLocal} onChange={(e) => setToLocal(e.target.value)} placeholder="Numéro local" inputMode="tel" className="h-12 text-lg" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-sm text-muted-foreground">Montant</label>
            <div className="flex gap-2">
              <Input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} placeholder="0" inputMode="decimal" className="h-12 text-2xl font-bold" />
              <div className="flex rounded-xl border overflow-hidden shrink-0">
                {(['CDF', 'USD'] as const).map((c) => (
                  <button key={c} onClick={() => setCurrency(c)} className={`px-3 text-sm font-semibold ${currency === c ? 'bg-primary text-primary-foreground' : 'bg-background'}`}>{c}</button>
                ))}
              </div>
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-sm text-muted-foreground">Depuis mon numéro</label>
            <Input value={from} onChange={(e) => setFrom(e.target.value)} placeholder="+243 ..." inputMode="tel" />
          </div>
          {n > 0 && (
            <div className="rounded-xl bg-muted p-3 text-sm space-y-1">
              <div className="flex justify-between"><span>Le destinataire reçoit</span><b>{quote && !quote.error ? fmt(quote.payoutAmount, quote.payoutCurrency) : fmt(f.net, currency)}</b></div>
              <div className="flex justify-between text-muted-foreground"><span>Frais</span><span>{fmt(f.fees, currency)}</span></div>
              <div className="flex justify-between border-t pt-1"><span>Vous payez</span><b>{fmt(f.total, currency)}</b></div>
              {quote?.error && <div className="text-destructive text-xs pt-1">{quote.error}</div>}
            </div>
          )}
          <Button onClick={send} disabled={sending} className="w-full h-12 text-base rounded-xl">
            {sending ? <Loader2 className="w-5 h-5 animate-spin" /> : <><Send className="w-5 h-5 mr-2" /> Envoyer</>}
          </Button>
        </CardContent>
      </Card>

      {list.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-muted-foreground">Derniers transferts</h2>
          {list.map((t) => (
            <div key={t.id} className="flex items-center justify-between rounded-xl border p-3 gap-2">
              <div className="min-w-0">
                <div className="font-medium truncate">{t.recipient_name || t.recipient_phone}</div>
                <div className="text-xs text-muted-foreground flex items-center gap-1">{icon(t.status)} {label(t.status)}{(t.status === 'failed' || t.status === 'refunded') && t.failure_reason ? ` · ${t.failure_reason}` : ''}</div>
              </div>
              <div className="font-bold whitespace-nowrap">{t.payout_amount && t.payout_currency ? fmt(Number(t.payout_amount), t.payout_currency) : fmt(Number(t.amount), t.currency)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
