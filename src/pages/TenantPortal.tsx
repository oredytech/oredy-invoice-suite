import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import SignaturePad from '@/components/contracts/SignaturePad';
import { buildPaymentUrl } from '@/lib/shwary';
import { formatMoney, overduePeriods, nextDueDate, periodLabel, printDocument, receiptHtml, leaseHtml } from '@/lib/rentals';
import { Building2, Smartphone, FileText, Receipt, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';

export default function TenantPortal() {
  const { token } = useParams();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [months, setMonths] = useState(1);
  const [paying, setPaying] = useState(false);
  const [signing, setSigning] = useState(false);
  const [linking, setLinking] = useState(false);
  const { user } = useOfflineAuth();
  const canLink = !!user && !user.isOffline;

  const load = async () => {
    const { data } = await (supabase.rpc as any)('get_lease_portal', { p_token: token });
    setData(data); setLoading(false);
    if (data) {
      const o = overduePeriods(data.lease, (data.payments || []).map((p: any) => p.period));
      setMonths(Math.max(1, o.length));
    }
  };
  useEffect(() => { load(); }, [token]);

  if (loading) return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Chargement…</div>;
  if (!data) return <div className="min-h-screen flex items-center justify-center text-muted-foreground p-6 text-center">Lien invalide ou expiré.</div>;

  const { lease, property, landlord, payments } = data;
  const paid = (payments || []).map((p: any) => p.period);
  const overdue = overduePeriods(lease, paid);
  const landlordName = landlord?.company_name || 'Le Bailleur';

  const pay = async () => {
    setPaying(true);
    const { data: prToken, error } = await (supabase.rpc as any)('create_lease_payment_request', { p_token: token, p_months: months });
    setPaying(false);
    if (error || !prToken) return toast.error('Paiement indisponible pour ce bail');
    window.location.href = buildPaymentUrl(prToken);
  };

  // Holding this private link proves the tenant received it: it links the lease to the signed-in account.
  const linkToAccount = async () => {
    setLinking(true);
    const { data: ok, error } = await (supabase.rpc as any)('claim_lease', { p_token: token });
    setLinking(false);
    if (error || !ok) return toast.error('Impossible d’ajouter ce bail à votre espace');
    toast.success('Bail ajouté à votre espace locataire');
  };

  const sign = async (sig: string) => {
    setSigning(true);
    const { data: ok } = await (supabase.rpc as any)('sign_lease_with_token', { p_token: token, p_signature: sig });
    setSigning(false);
    if (ok) { toast.success('Bail signé'); load(); } else toast.error('Signature impossible');
  };

  return (
    <div className="min-h-screen bg-muted/30 p-4">
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="text-center space-y-1 pt-4">
          <Building2 className="w-10 h-10 mx-auto text-primary" />
          <h1 className="text-xl font-bold">Espace locataire</h1>
          <p className="text-sm text-muted-foreground">{property?.name} · {[property?.address, property?.city].filter(Boolean).join(', ')}</p>
          <p className="text-xs text-muted-foreground">Bailleur : {landlordName}{landlord?.phone ? ` · ${landlord.phone}` : ''}</p>
        </div>

        {canLink && (
          <Card className="rounded-xl"><CardContent className="p-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">Retrouvez ce bail dans votre espace locataire FACELECT.</p>
            <Button size="sm" variant="outline" className="rounded-xl" disabled={linking} onClick={linkToAccount}>
              {linking ? 'Ajout…' : 'Ajouter à mon espace'}
            </Button>
          </CardContent></Card>
        )}

        <Card className="rounded-xl"><CardContent className="p-4 space-y-3">
          <div className="flex justify-between items-start gap-2 flex-wrap">
            <div>
              <div className="text-sm text-muted-foreground">Bonjour {lease.tenant_name}</div>
              <div className="text-2xl font-bold break-words">{formatMoney(lease.rent_amount, lease.currency)} <span className="text-sm font-normal text-muted-foreground">/ mois</span></div>
              <div className="text-sm text-muted-foreground">Prochaine échéance : {nextDueDate(lease, paid).toLocaleDateString('fr-FR')}</div>
            </div>
            {overdue.length ? <Badge variant="destructive">{overdue.length} mois en retard</Badge> : <Badge variant="secondary">À jour</Badge>}
          </div>
          {overdue.length > 0 && <p className="text-sm">Mois impayés : {overdue.map(periodLabel).join(', ')}</p>}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm">Payer</span>
            <Input type="number" min={1} max={12} value={months} onChange={(e) => setMonths(Math.min(12, Math.max(1, Number(e.target.value) || 1)))} className="w-20" />
            <span className="text-sm">mois = <b>{formatMoney(months * Number(lease.rent_amount), lease.currency)}</b></span>
          </div>
          <Button className="w-full rounded-xl" disabled={paying || lease.status !== 'active'} onClick={pay}>
            <Smartphone className="w-4 h-4 mr-2" />{paying ? 'Préparation…' : 'Payer par Mobile Money'}
          </Button>
        </CardContent></Card>

        <Card className="rounded-xl"><CardContent className="p-4 space-y-3">
          <div className="flex justify-between items-center gap-2 flex-wrap">
            <div className="font-semibold flex items-center gap-2"><FileText className="w-4 h-4" />Contrat de bail</div>
            <Button size="sm" variant="outline" className="rounded-xl" onClick={() => printDocument('Contrat de bail', leaseHtml(lease.terms || ''))}>Voir / imprimer</Button>
          </div>
          <div className="text-sm text-muted-foreground">Du {new Date(lease.start_date).toLocaleDateString('fr-FR')}{lease.end_date ? ` au ${new Date(lease.end_date).toLocaleDateString('fr-FR')}` : ''} · Garantie {formatMoney(lease.deposit_amount, lease.currency)}</div>
          {lease.tenant_signed_at ? (
            <p className="text-sm flex items-center gap-1"><CheckCircle2 className="w-4 h-4 text-primary" />Signé le {new Date(lease.tenant_signed_at).toLocaleDateString('fr-FR')}</p>
          ) : (
            <div className="space-y-2">
              <p className="text-sm">Signez le bail ci-dessous :</p>
              <div className={signing ? 'opacity-50 pointer-events-none' : ''}><SignaturePad onSign={sign} width={320} height={150} /></div>
            </div>
          )}
        </CardContent></Card>

        <Card className="rounded-xl"><CardContent className="p-4 space-y-2">
          <div className="font-semibold flex items-center gap-2"><Receipt className="w-4 h-4" />Mes quittances</div>
          {!(payments || []).length && <p className="text-sm text-muted-foreground">Aucun paiement enregistré.</p>}
          {(payments || []).map((p: any, i: number) => (
            <div key={i} className="flex items-center justify-between gap-2 text-sm border-b last:border-0 py-2">
              <span>{periodLabel(p.period)} · {formatMoney(p.amount, p.currency)}</span>
              <Button size="sm" variant="ghost" onClick={() => printDocument('Quittance', receiptHtml({
                number: p.receipt_number || '-', landlord: landlordName, tenant: lease.tenant_name, property: property?.name || '',
                period: p.period, amount: p.amount, currency: p.currency, paidAt: new Date(p.paid_at).toLocaleDateString('fr-FR'), method: p.method,
              }))}>Quittance</Button>
            </div>
          ))}
        </CardContent></Card>
      </div>
    </div>
  );
}
