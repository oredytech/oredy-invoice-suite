import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAdminStatus } from '@/hooks/useAdminStatus';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { EmailComposer } from '@/components/admin/EmailComposer';
import { FeedbackAdmin } from '@/components/admin/FeedbackAdmin';
import { Loader2, RefreshCw, ShieldCheck, Copy } from 'lucide-react';

const CALLBACK = `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/pawapay-callback`;
const ONLINE_MS = 5 * 60 * 1000;
const fmt = (n: number, c: string) => `${Number(n || 0).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} ${c}`;
const date = (d?: string | null) => (d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const isOnline = (d?: string | null) => !!d && Date.now() - new Date(d).getTime() < ONLINE_MS;

const STATUS: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  completed: { label: 'Réussi', variant: 'default' },
  submitted: { label: 'En cours', variant: 'secondary' },
  sending: { label: 'En cours d’envoi', variant: 'secondary' },
  pending: { label: 'En attente', variant: 'outline' },
  failed: { label: 'Échec', variant: 'destructive' },
  refunded: { label: 'Remboursé', variant: 'outline' },
};
const StatusBadge = ({ s }: { s: string }) => <Badge variant={STATUS[s]?.variant || 'outline'}>{STATUS[s]?.label || s}</Badge>;

const CB_LABEL: Record<string, string> = { all: 'Tous', processed: 'Traité', ignored: 'Ignoré', error: 'Erreur', rejected: 'Rejeté', received: 'Reçu' };
const CB_TYPE: Record<string, string> = { deposit: 'Dépôt', payout: 'Versement', refund: 'Remboursement', unknown: 'Inconnu' };

// Sender was charged once a payout was attempted or the transfer progressed past the deposit.
const debited = (t: any) => !!t.pawapay_payout_id || ['sending', 'completed', 'refunded'].includes(t.status);

async function call(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('admin-actions', { body });
  if (error) throw new Error(error.message);
  if (data?.error) throw new Error(data.error);
  return data;
}

export default function AdminConsole() {
  const { isAdmin } = useAdminStatus();
  const { toast } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [tFilter, setTFilter] = useState('all');
  const [q, setQ] = useState('');
  const [w, setW] = useState({ amount: '', currency: 'CDF', phone: '' });
  const [busy, setBusy] = useState(false);
  const [cbFilter, setCbFilter] = useState('all');
  const [mail, setMail] = useState({ audience: 'all', subject: '', html: '', ctaLabel: '', ctaUrl: '' });
  const [retrying, setRetrying] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setData(await call({ action: 'overview' })); }
    catch (e) { toast({ title: 'Erreur', description: (e as Error).message, variant: 'destructive' }); }
    finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);

  const users: any[] = data?.users || [];
  const transfers: any[] = data?.transfers || [];
  const payments: any[] = data?.payments || [];
  const callbacks: any[] = data?.callbacks || [];
  const emailOf = useMemo(() => new Map(users.map((u) => [u.id, u.email])), [users]);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    transfers.forEach((t) => { c[t.status] = (c[t.status] || 0) + 1; });
    return c;
  }, [transfers]);

  if (!isAdmin) {
    return <div className="p-6 text-center text-muted-foreground">Accès réservé à l’administrateur.</div>;
  }

  const suspend = async (u: any) => {
    const s = !u.is_suspended;
    const reason = s ? window.prompt(`Motif de la suspension de ${u.email} :`, 'Abus') : null;
    if (s && reason === null) return;
    try { await call({ action: s ? 'suspend' : 'unsuspend', userId: u.id, reason }); toast({ title: s ? 'Utilisateur suspendu' : 'Suspension levée' }); load(); }
    catch (e) { toast({ title: 'Erreur', description: (e as Error).message, variant: 'destructive' }); }
  };

  const broadcast = async (test: boolean) => {
    if (!test && !window.confirm('Envoyer ce message à tous les destinataires choisis ?')) return;
    setBusy(true);
    try {
      const r = await call({ action: 'broadcast', ...mail, test });
      toast({ title: test ? 'Test envoyé à votre adresse' : `${r.sent} / ${r.total} emails envoyés`, description: r.errors?.length ? r.errors[0] : undefined, variant: r.errors?.length ? 'destructive' : undefined });
      if (!test && !r.errors?.length) setMail({ ...mail, subject: '', html: '', ctaLabel: '', ctaUrl: '' });
      load();
    } catch (e) { toast({ title: 'Envoi impossible', description: (e as Error).message, variant: 'destructive' }); }
    finally { setBusy(false); }
  };

  const retry = async (t: any) => {
    if (!window.confirm(`Renvoyer ${fmt(t.payout_amount ?? t.amount, t.payout_currency || t.currency)} à ${t.recipient_phone} ?`)) return;
    setRetrying(t.id);
    try { await call({ action: 'retry_payout', transferId: t.id }); toast({ title: 'Envoi relancé', description: 'Le statut se mettra à jour à la confirmation de pawaPay.' }); load(); }
    catch (e) { toast({ title: 'Renvoi impossible', description: (e as Error).message, variant: 'destructive' }); load(); }
    finally { setRetrying(null); }
  };

  const withdraw = async () => {
    const bal = data?.balances?.find((b: any) => b.currency === w.currency);
    if (Number(w.amount) > (bal?.available || 0) && !window.confirm('Le montant dépasse les commissions disponibles calculées. Continuer ?')) return;
    setBusy(true);
    try { await call({ action: 'withdraw', ...w, amount: Number(w.amount) }); toast({ title: 'Retrait envoyé', description: 'Confirmez la réception sur votre Mobile Money.' }); setW({ ...w, amount: '' }); load(); }
    catch (e) { toast({ title: 'Retrait refusé', description: (e as Error).message, variant: 'destructive' }); }
    finally { setBusy(false); }
  };

  const filteredT = transfers.filter((t) => tFilter === 'all' || t.status === tFilter);
  const filteredU = users.filter((u) => !q || `${u.email} ${u.company_name || ''}`.toLowerCase().includes(q.toLowerCase()));
  const online = users.filter((u) => isOnline(u.last_seen_at));

  return (
    <div className="p-4 md:p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-7 h-7 text-primary" />
          <h1 className="text-2xl font-bold">Console administrateur</h1>
        </div>
        <Button variant="outline" onClick={load} disabled={loading}>
          {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-2" />}Actualiser
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          ['Utilisateurs', users.length], ['En ligne', online.length],
          ['Transferts', transfers.length], ['Échecs', (counts.failed || 0) + (counts.refunded || 0)],
        ].map(([l, v]) => (
          <Card key={l as string} className="rounded-xl"><CardContent className="p-4"><p className="text-xs text-muted-foreground">{l}</p><p className="text-2xl font-bold">{v}</p></CardContent></Card>
        ))}
      </div>

      <Tabs defaultValue="transfers">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="transfers">Transferts</TabsTrigger>
          <TabsTrigger value="payments">Paiements</TabsTrigger>
          <TabsTrigger value="users">Utilisateurs</TabsTrigger>
          <TabsTrigger value="commissions">Commissions</TabsTrigger>
          <TabsTrigger value="emails">Emails</TabsTrigger>
          <TabsTrigger value="feedback">Suggestions & problèmes</TabsTrigger>
          <TabsTrigger value="callbacks">Callbacks pawaPay</TabsTrigger>
          <TabsTrigger value="log">Journal</TabsTrigger>
          <TabsTrigger value="setup">Liens pawaPay</TabsTrigger>
        </TabsList>

        <TabsContent value="transfers" className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {['all', 'completed', 'submitted', 'sending', 'failed', 'refunded'].map((s) => (
              <Button key={s} size="sm" variant={tFilter === s ? 'default' : 'outline'} onClick={() => setTFilter(s)}>
                {s === 'all' ? 'Tous' : STATUS[s].label} ({s === 'all' ? transfers.length : counts[s] || 0})
              </Button>
            ))}
          </div>
          <div className="space-y-2">
            {filteredT.map((t) => (
              <Card key={t.id} className="rounded-xl"><CardContent className="p-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <p className="font-medium break-all">{t.sender_phone} → {t.recipient_phone} {t.recipient_country ? `(${t.recipient_country})` : ''}</p>
                  <p className="text-xs text-muted-foreground break-all">{emailOf.get(t.user_id) || t.user_id} · {date(t.created_at)}</p>
                  <div className="flex flex-wrap gap-1 mt-1 text-xs">
                    <Badge variant={debited(t) ? 'default' : 'outline'}>{debited(t) ? 'Envoyeur débité' : 'Envoyeur non débité'}</Badge>
                    <Badge variant={t.status === 'completed' ? 'default' : t.status === 'refunded' ? 'outline' : 'secondary'}>
                      {t.status === 'completed' ? 'Destinataire a reçu' : t.status === 'refunded' ? 'Rendu à l’envoyeur' : debited(t) ? 'Destinataire n’a pas reçu' : 'Pas encore envoyé'}
                    </Badge>
                  </div>
                  {t.failure_reason && <p className="text-xs text-destructive break-words">{t.failure_reason}</p>}
                </div>
                <div className="text-right space-y-1">
                  <p className="font-semibold">{fmt(t.amount, t.currency)}</p>
                  {t.payout_currency && t.payout_currency !== t.currency && <p className="text-xs">reçoit {fmt(t.payout_amount, t.payout_currency)}</p>}
                  <p className="text-xs text-muted-foreground">frais {fmt(t.fee_amount, t.currency)}</p>
                  <StatusBadge s={t.status} />
                  {(t.status === 'failed' || t.status === 'sending') && (
                    <Button size="sm" variant="outline" className="block ml-auto" disabled={retrying === t.id} onClick={() => retry(t)}>
                      {retrying === t.id ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Renvoyer au destinataire'}
                    </Button>
                  )}
                </div>
              </CardContent></Card>
            ))}
            {!filteredT.length && <p className="text-sm text-muted-foreground">Aucun transfert.</p>}
          </div>
        </TabsContent>

        <TabsContent value="payments" className="space-y-2">
          {payments.map((p) => (
            <Card key={p.id} className="rounded-xl"><CardContent className="p-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <div className="min-w-0">
                <p className="font-medium break-all">{p.reference || p.recipient_name || 'Paiement'} · {p.client_phone || '—'}</p>
                <p className="text-xs text-muted-foreground break-all">Vendeur : {emailOf.get(p.user_id) || p.user_id} · {date(p.created_at)}</p>
                {(p.failure_reason || p.payout_failure_reason) && <p className="text-xs text-destructive break-words">{p.failure_reason || p.payout_failure_reason}</p>}
              </div>
              <div className="text-right space-y-1">
                <p className="font-semibold">{fmt(p.charged_amount ?? p.amount, p.charged_currency || p.currency)}</p>
                <div className="flex gap-1 justify-end"><StatusBadge s={p.status} />{p.payout_status && <Badge variant="outline">Versement : {STATUS[p.payout_status]?.label || p.payout_status}</Badge>}</div>
              </div>
            </CardContent></Card>
          ))}
          {!payments.length && <p className="text-sm text-muted-foreground">Aucun paiement.</p>}
        </TabsContent>

        <TabsContent value="users" className="space-y-3">
          <Input placeholder="Rechercher un email ou une entreprise" value={q} onChange={(e) => setQ(e.target.value)} />
          {filteredU.map((u) => (
            <Card key={u.id} className="rounded-xl"><CardContent className="p-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <div className="min-w-0">
                <p className="font-medium break-all flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${isOnline(u.last_seen_at) ? 'bg-primary' : 'bg-muted-foreground/40'}`} />
                  {u.email} {u.is_admin && <Badge>Admin</Badge>} {u.is_suspended && <Badge variant="destructive">Suspendu</Badge>}
                </p>
                <p className="text-xs text-muted-foreground">{u.company_name || '—'} · {u.sector || '—'} · inscrit {date(u.created_at)}</p>
                <p className="text-xs text-muted-foreground">Vu {isOnline(u.last_seen_at) ? 'en ligne maintenant' : date(u.last_seen_at || u.last_sign_in_at)}</p>
                {u.suspended_reason && <p className="text-xs text-destructive">Motif : {u.suspended_reason}</p>}
              </div>
              {!u.is_admin && (
                <Button size="sm" variant={u.is_suspended ? 'outline' : 'destructive'} onClick={() => suspend(u)}>
                  {u.is_suspended ? 'Réactiver' : 'Suspendre'}
                </Button>
              )}
            </CardContent></Card>
          ))}
        </TabsContent>

        <TabsContent value="commissions" className="space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(data?.balances || []).map((b: any) => (
              <Card key={b.currency} className="rounded-xl"><CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Commissions FACELECT · {b.currency}</p>
                <p className="text-2xl font-bold break-all">{fmt(b.available, b.currency)}</p>
                <p className="text-xs text-muted-foreground">Gagné {fmt(b.earned, b.currency)} · retiré {fmt(b.withdrawn, b.currency)}</p>
              </CardContent></Card>
            ))}
            {!data?.balances?.length && <p className="text-sm text-muted-foreground">Aucune commission encaissée pour l’instant.</p>}
          </div>
          <Card className="rounded-xl">
            <CardHeader><CardTitle className="text-base">Retirer vers mon Mobile Money</CardTitle></CardHeader>
            <CardContent className="grid sm:grid-cols-4 gap-2">
              <Input placeholder="Numéro, ex. 243812345678" value={w.phone} onChange={(e) => setW({ ...w, phone: e.target.value })} className="sm:col-span-2" />
              <Input type="number" placeholder="Montant" value={w.amount} onChange={(e) => setW({ ...w, amount: e.target.value })} />
              <Select value={w.currency} onValueChange={(v) => setW({ ...w, currency: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{Array.from(new Set(['CDF', 'USD', ...(data?.balances || []).map((b: any) => b.currency)])).map((c) => <SelectItem key={c as string} value={c as string}>{c as string}</SelectItem>)}</SelectContent>
              </Select>
              <Button className="sm:col-span-4" onClick={withdraw} disabled={busy || !w.phone || !(Number(w.amount) > 0)}>
                {busy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Retirer
              </Button>
            </CardContent>
          </Card>
          <div className="space-y-2">
            {(data?.withdrawals || []).map((x: any) => (
              <Card key={x.id} className="rounded-xl"><CardContent className="p-3 flex flex-wrap justify-between gap-2 text-sm">
                <div><p className="font-medium">{x.phone}</p><p className="text-xs text-muted-foreground">{date(x.created_at)}</p>{x.failure_reason && <p className="text-xs text-destructive">{x.failure_reason}</p>}</div>
                <div className="text-right"><p className="font-semibold">{fmt(x.amount, x.currency)}</p><StatusBadge s={x.status} /></div>
              </CardContent></Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="emails">
          <Card className="rounded-xl"><CardContent className="p-4 space-y-3">
            <p className="text-sm text-muted-foreground">Envoyez un message par email aux inscrits FACELECT (les comptes suspendus et non confirmés sont exclus).</p>
            <div className="flex flex-wrap gap-2">
              {[['all', 'Tous les inscrits'], ['active', 'Actifs (30 jours)'], ['inactive', 'Inactifs (30 jours +)']].map(([v, l]) => (
                <Button key={v} size="sm" variant={mail.audience === v ? 'default' : 'outline'} onClick={() => setMail({ ...mail, audience: v })}>{l}</Button>
              ))}
            </div>
            <EmailComposer value={mail} onChange={(d) => setMail({ ...mail, ...d })} />
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={busy} onClick={() => broadcast(true)}>M’envoyer un test</Button>
              <Button disabled={busy} onClick={() => broadcast(false)}>{busy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Envoyer</Button>
            </div>
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="feedback"><FeedbackAdmin /></TabsContent>

        <TabsContent value="callbacks" className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {['all', 'processed', 'ignored', 'error', 'rejected'].map((f) => (
              <Button key={f} size="sm" variant={cbFilter === f ? 'default' : 'outline'} onClick={() => setCbFilter(f)}>
                {CB_LABEL[f]} ({f === 'all' ? callbacks.length : callbacks.filter((c) => c.processing_status === f).length})
              </Button>
            ))}
          </div>
          {callbacks.filter((c) => cbFilter === 'all' || c.processing_status === cbFilter).map((c) => (
            <Card key={c.id} className="rounded-xl"><CardContent className="p-3 space-y-1 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">{CB_TYPE[c.event_type] || c.event_type}</Badge>
                  {c.pawapay_status && <Badge variant="secondary">{c.pawapay_status}</Badge>}
                  <Badge variant={c.processing_status === 'error' || c.processing_status === 'rejected' ? 'destructive' : c.processing_status === 'processed' ? 'default' : 'outline'}>{CB_LABEL[c.processing_status] || c.processing_status}</Badge>
                </div>
                <span className="text-xs text-muted-foreground">{date(c.created_at)}</span>
              </div>
              {c.note && <p>{c.note}</p>}
              {c.error && <p className="text-destructive">{c.error}</p>}
              <details className="text-xs text-muted-foreground"><summary className="cursor-pointer break-all">ID {c.pawapay_id || '—'}</summary>
                <pre className="mt-1 whitespace-pre-wrap break-all rounded-lg bg-muted p-2">{JSON.stringify(c.payload, null, 2)}</pre></details>
            </CardContent></Card>
          ))}
          {!callbacks.length && <p className="text-sm text-muted-foreground">Aucun callback reçu pour l’instant.</p>}
        </TabsContent>

        <TabsContent value="log" className="space-y-2">
          {(data?.logs || []).map((l: any) => (
            <div key={l.id} className="text-sm border rounded-xl p-3">
              <p className="font-medium">{l.action} {l.target_user_id ? `· ${emailOf.get(l.target_user_id) || l.target_user_id}` : ''}</p>
              <p className="text-xs text-muted-foreground break-all">{date(l.created_at)} · {JSON.stringify(l.details)}</p>
            </div>
          ))}
          {!data?.logs?.length && <p className="text-sm text-muted-foreground">Aucune action.</p>}
        </TabsContent>

        <TabsContent value="setup">
          <Card className="rounded-xl"><CardContent className="p-4 space-y-3 text-sm">
            <p>Dans votre espace pawaPay, collez cette même adresse pour les trois types de retour : <b>Dépôts</b>, <b>Versements (payouts)</b> et <b>Remboursements</b>.</p>
            <div className="flex gap-2 items-center"><code className="flex-1 break-all rounded-lg bg-muted p-2">{CALLBACK}</code>
              <Button size="icon" variant="outline" aria-label="Copier" onClick={() => { navigator.clipboard.writeText(CALLBACK); toast({ title: 'Copié' }); }}><Copy className="w-4 h-4" /></Button>
            </div>
          </CardContent></Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
