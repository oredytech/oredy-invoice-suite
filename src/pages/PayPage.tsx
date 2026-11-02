import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Smartphone, CheckCircle2, XCircle, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { getPaymentRequestByToken, initiateShwaryPayment, getPublicMerchantInfo, PaymentRequestRow, PublicMerchantInfo } from '@/lib/shwary';

export default function PayPage() {
  const { token } = useParams<{ token: string }>();
  const [pr, setPr] = useState<PaymentRequestRow | null>(null);
  const [merchant, setMerchant] = useState<PublicMerchantInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [phone, setPhone] = useState('+243');
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    if (!token) return;
    const data = await getPaymentRequestByToken(token);
    setPr(data);
    const info = await getPublicMerchantInfo(token);
    setMerchant(info);
    setLoading(false);
  };

  useEffect(() => { load(); }, [token]);

  // Poll status while pending/submitted
  useEffect(() => {
    if (!pr) return;
    if (!['pending', 'submitted'].includes(pr.status)) return;
    const t = setInterval(async () => {
      const { data } = await supabase
        .from('payment_requests' as any)
        .select('*')
        .eq('id', pr.id)
        .maybeSingle();
      if (data) setPr(data as unknown as PaymentRequestRow);
    }, 4000);
    return () => clearInterval(t);
  }, [pr?.id, pr?.status]);

  const handlePay = async () => {
    if (!pr) return;
    if (!phone.startsWith('+')) {
      toast.error('Le numéro doit commencer par +243');
      return;
    }
    setSubmitting(true);
    try {
      await initiateShwaryPayment(pr.id, phone, false);
      toast.success('Demande envoyée — confirmez sur votre téléphone');
      await load();
    } catch (e: any) {
      toast.error(e?.message || 'Erreur lors de l\'initiation du paiement');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!pr) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="max-w-md w-full"><CardContent className="p-8 text-center">
          <XCircle className="w-12 h-12 text-destructive mx-auto mb-3" />
          <p>Lien de paiement introuvable ou expiré.</p>
        </CardContent></Card>
      </div>
    );
  }

  const isDone = pr.status === 'completed';
  const isFailed = ['failed', 'cancelled'].includes(pr.status);
  const isPending = ['pending', 'submitted'].includes(pr.status) && !!((pr as any).pawapay_deposit_id || pr.shwary_tx_id);

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/10 via-background to-secondary/10 flex items-center justify-center p-4">
      <Card className="max-w-md w-full shadow-xl border-0">
        <CardHeader className="text-center">
          {merchant?.logo_url ? (
            <img
              src={merchant.logo_url}
              alt={merchant.company_name || 'Logo'}
              className="mx-auto max-h-16 w-auto object-contain mb-2"
            />
          ) : (
            <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center mb-2">
              <Smartphone className="w-7 h-7 text-white" />
            </div>
          )}
          {merchant?.company_name && (
            <p className="text-base font-bold text-foreground">{merchant.company_name}</p>
          )}
          {(merchant?.rccm || merchant?.id_nat || merchant?.tax_number) && (
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              {merchant?.rccm && <span>RCCM : {merchant.rccm}</span>}
              {merchant?.rccm && (merchant?.id_nat || merchant?.tax_number) && <span> · </span>}
              {merchant?.id_nat && <span>ID Nat. : {merchant.id_nat}</span>}
              {merchant?.id_nat && merchant?.tax_number && <span> · </span>}
              {merchant?.tax_number && <span>NIF : {merchant.tax_number}</span>}
            </p>
          )}
          <CardTitle className="pt-2">Paiement Mobile Money</CardTitle>
          <p className="text-sm text-muted-foreground">Paiement sécurisé par Mobile Money</p>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="rounded-xl border bg-muted/30 p-4 space-y-2">
            {pr.recipient_name && <p className="text-sm"><span className="text-muted-foreground">Bénéficiaire :</span> <strong>{pr.recipient_name}</strong></p>}
            {pr.reference && <p className="text-sm"><span className="text-muted-foreground">Référence :</span> {pr.reference}</p>}
            {pr.description && <p className="text-sm text-muted-foreground">{pr.description}</p>}
            <div className="flex items-baseline justify-between pt-2 border-t">
              <span className="text-muted-foreground text-sm">Montant à payer</span>
              <span className="text-2xl font-bold text-primary">{Number(pr.amount).toLocaleString()} {pr.currency}</span>
            </div>
            {(pr as any).charged_amount && (pr as any).charged_currency && (pr as any).charged_currency !== pr.currency && (
              <p className="text-xs text-muted-foreground text-right">
                ≈ {Number((pr as any).charged_amount).toLocaleString()} {(pr as any).charged_currency} débité sur Mobile Money
              </p>
            )}
          </div>

          {isDone ? (
            <div className="rounded-xl bg-green-50 dark:bg-green-950/30 border border-green-300 p-4 text-center">
              <CheckCircle2 className="w-10 h-10 text-green-600 mx-auto mb-2" />
              <p className="font-semibold text-green-700 dark:text-green-300">Paiement réussi</p>
              <p className="text-xs text-muted-foreground mt-1">Merci pour votre paiement.</p>
            </div>
          ) : isFailed ? (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-300 p-4 text-center">
              <XCircle className="w-10 h-10 text-red-600 mx-auto mb-2" />
              <p className="font-semibold text-red-700 dark:text-red-300">Paiement {pr.status === 'cancelled' ? 'annulé' : 'échoué'}</p>
              {pr.failure_reason && <p className="text-xs text-muted-foreground mt-1">{pr.failure_reason}</p>}
              <Button className="mt-3" variant="outline" onClick={() => setPr({ ...pr, status: 'new', shwary_tx_id: null, pawapay_deposit_id: null } as any)}>Réessayer</Button>
            </div>
          ) : isPending ? (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 p-4 text-center">
              <Clock className="w-10 h-10 text-amber-600 mx-auto mb-2 animate-pulse" />
              <p className="font-semibold">En attente de votre confirmation</p>
              <p className="text-xs text-muted-foreground mt-1">Vérifiez votre téléphone et validez le paiement Mobile Money.</p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-2">
                <Label>Votre numéro Mobile Money</Label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+243812345678" />
                <p className="text-[11px] text-muted-foreground">Format international, ex. +243 pour la RDC</p>
              </div>
              <Button onClick={handlePay} disabled={submitting} className="w-full bg-gradient-to-r from-primary to-secondary text-white">
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : `Payer ${Number(pr.amount).toLocaleString()} ${pr.currency}`}
              </Button>
            </div>
          )}

          <p className="text-[11px] text-center text-muted-foreground">
            Transaction sécurisée · {merchant?.company_name || 'FACELECT'}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}