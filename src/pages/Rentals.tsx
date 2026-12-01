import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { useOfflineProfile } from '@/hooks/useOfflineProfile';
import { useFileUpload } from '@/hooks/useFileUpload';
import { createPaymentRequest, buildPaymentUrl } from '@/lib/shwary';
import {
  overduePeriods, nextDueDate, renewEndDate, daysUntil, formatMoney, periodKey, periodLabel,
  defaultLeaseTerms, printDocument, receiptHtml, leaseHtml, guaranteeSchedule,
} from '@/lib/rentals';
import { ALL_CURRENCIES } from '@/types/invoice';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import {
  Building2, Sparkles, Plus, Home as HomeIcon, Users, Wallet, ClipboardCheck, MessageCircle, Mail, Link2,
  RefreshCw, FileText, Receipt, Trash2, Smartphone, AlertTriangle,
} from 'lucide-react';

type Row = Record<string, any>;
const today = () => new Date().toISOString().slice(0, 10);
const guaranteeMonths = (l: Row) => {
  if (l.guarantee_months != null) return l.guarantee_months;
  const rent = Number(l.rent_amount || 0), dep = Number(l.deposit_amount || 0);
  return rent > 0 && dep > 0 ? Math.round(dep / rent) : 0;
};

export default function Rentals() {
  const { user, isOnline } = useOfflineAuth();
  const { profile, updateProfile } = useOfflineProfile();
  const [payoutPhone, setPayoutPhone] = useState('');
  const [savingPayout, setSavingPayout] = useState(false);
  useEffect(() => { setPayoutPhone((profile as any)?.payoutPhone || ''); }, [(profile as any)?.payoutPhone]);
  const savePayout = async () => {
    const digits = payoutPhone.replace(/\D/g, '');
    if (digits.length < 9) { toast.error('Numéro invalide (ex. 243812345678)'); return; }
    setSavingPayout(true);
    try { await updateProfile({ payoutPhone: digits } as any); toast.success('Numéro de réception enregistré'); }
    catch { toast.error('Impossible d’enregistrer le numéro'); }
    setSavingPayout(false);
  };
  const { uploadFile, uploading } = useFileUpload();
  const landlordName = (profile as any)?.company_name || (profile as any)?.companyName || user?.email || 'Le Bailleur';

  const [properties, setProperties] = useState<Row[]>([]);
  const [leases, setLeases] = useState<Row[]>([]);
  const [payments, setPayments] = useState<Row[]>([]);
  const [inspections, setInspections] = useState<Row[]>([]);
  const [apps, setApps] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  const [propDlg, setPropDlg] = useState<Row | null>(null);
  const [leaseDlg, setLeaseDlg] = useState<Row | null>(null);
  const [payDlg, setPayDlg] = useState<Row | null>(null);
  const [inspDlg, setInspDlg] = useState<Row | null>(null);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const [p, l, r, i, a] = await Promise.all([
      supabase.from('properties').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('leases').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('rent_payments').select('*').eq('user_id', user.id).order('paid_at', { ascending: false }),
      supabase.from('property_inspections').select('*').eq('user_id', user.id).order('inspection_date', { ascending: false }),
      supabase.from('rental_applications').select('*').eq('owner_id', user.id).order('created_at', { ascending: false }),
    ]);
    setApps(a.data || []);
    setProperties(p.data || []); setLeases(l.data || []); setPayments(r.data || []); setInspections(i.data || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, [user?.id]);

  const propName = (id: string) => properties.find((p) => p.id === id)?.name || '—';
  const leaseById = (id: string) => leases.find((l) => l.id === id);
  const paidOf = (leaseId: string) => payments.filter((p) => p.lease_id === leaseId).map((p) => p.period);

  const stats = useMemo(() => {
    const active = leases.filter((l) => l.status === 'active');
    let overdueCount = 0; const overdueByCur: Record<string, number> = {};
    active.forEach((l) => {
      const o = overduePeriods(l as any, paidOf(l.id));
      overdueCount += o.length;
      if (o.length) overdueByCur[l.currency] = (overdueByCur[l.currency] || 0) + o.length * Number(l.rent_amount);
    });
    const month = periodKey(new Date());
    const collected: Record<string, number> = {};
    payments.filter((p) => p.period === month).forEach((p) => { collected[p.currency] = (collected[p.currency] || 0) + Number(p.amount); });
    return { active: active.length, overdueCount, overdueByCur, collected };
  }, [leases, payments]);

  const fmtMap = (m: Record<string, number>) => Object.entries(m).map(([c, v]) => formatMoney(v, c)).join(' · ') || '0';

  // ---------- Save handlers ----------
  const saveProperty = async () => {
    if (!user || !propDlg?.name) return toast.error('Nom du bien requis');
    const { features: _f, ...rest } = propDlg;
    const payload = { ...rest, user_id: user.id, default_rent: Number(propDlg.default_rent || 0), bedrooms: propDlg.bedrooms ? Number(propDlg.bedrooms) : null, available_from: propDlg.available_from || null, photos: propDlg.photos || [] };
    const { error } = propDlg.id
      ? await supabase.from('properties').update(payload).eq('id', propDlg.id)
      : await supabase.from('properties').insert(payload as any);
    if (error) return toast.error(error.message);
    toast.success('Bien enregistré'); setPropDlg(null); load();
  };

  const saveLease = async () => {
    if (!user || !leaseDlg?.property_id || !leaseDlg?.tenant_name) return toast.error('Bien et locataire requis');
    const months = guaranteeMonths(leaseDlg);
    const schedule = guaranteeSchedule({ ...leaseDlg, rent_amount: Number(leaseDlg.rent_amount), guarantee_months: months });
    if (!Number.isInteger(months) || months < 0 || months > 120 || (months > 0 && !schedule.dueDate)) return toast.error('Vérifiez la durée de garantie et la date de paiement');
    const prop = properties.find((p) => p.id === leaseDlg.property_id);
    const terms = leaseDlg.terms || defaultLeaseTerms({
      landlord: landlordName, tenant: leaseDlg.tenant_name, property: prop?.name || '', address: prop?.address,
      rent: Number(leaseDlg.rent_amount || 0), currency: leaseDlg.currency, dueDay: Number(leaseDlg.due_day || 5),
      deposit: schedule.total, start: leaseDlg.start_date, end: leaseDlg.end_date,
    });
    const { id, public_token, created_at, updated_at, guarantee_months, ...rest } = leaseDlg;
    const payload = {
      ...rest, terms, user_id: user.id, rent_amount: Number(rest.rent_amount || 0), due_day: schedule.dueDay || Number(rest.due_day || 5),
      guarantee_months: months, rent_paid_on: rest.rent_paid_on || null,
      deposit_amount: schedule.total, end_date: rest.end_date || null,
      tenant_email: rest.tenant_email?.trim() || null,
    };
    const { error } = id
      ? await supabase.from('leases').update(payload).eq('id', id)
      : await supabase.from('leases').insert(payload as any);
    if (error) return toast.error(error.message);
    toast.success('Bail enregistré'); setLeaseDlg(null); load();
  };

  const savePayment = async () => {
    if (!user || !payDlg) return;
    const lease = leaseById(payDlg.lease_id);
    if (!lease) return;
    const number = `QL-${Date.now().toString().slice(-8)}`;
    const { error } = await supabase.from('rent_payments').insert({
      user_id: user.id, lease_id: lease.id, period: payDlg.period, amount: Number(payDlg.amount),
      currency: lease.currency, paid_at: payDlg.paid_at, method: payDlg.method, receipt_number: number, notes: payDlg.notes || null,
    });
    if (error) return toast.error(error.message);
    toast.success('Paiement enregistré, quittance prête'); setPayDlg(null); load();
  };

  const saveInspection = async () => {
    if (!user || !inspDlg?.lease_id) return toast.error('Choisissez un bail');
    const { error } = await supabase.from('property_inspections').insert({ ...(inspDlg as any), user_id: user.id });
    if (error) return toast.error(error.message);
    toast.success('État des lieux enregistré'); setInspDlg(null); load();
  };

  const remove = async (table: 'properties' | 'leases' | 'rent_payments' | 'property_inspections', id: string) => {
    if (!confirm('Supprimer définitivement ?')) return;
    const { error } = await supabase.from(table).delete().eq('id', id);
    if (error) return toast.error(error.message);
    load();
  };

  // ---------- Actions ----------
  const portalUrl = (l: Row) => `${window.location.origin}/loyer/${l.public_token}`;

  const sendReminder = async (l: Row, channel: 'whatsapp' | 'email') => {
    const overdue = overduePeriods(l as any, paidOf(l.id));
    const months = overdue.length || 1;
    const amount = months * Number(l.rent_amount);
    let payLink = '';
    if (user && isOnline && amount > 0) {
      const pr = await createPaymentRequest({
        userId: user.id, amount, currency: l.currency, reference: `LOYER-${overdue[0] || periodKey(new Date())}`,
        description: `Loyer ${propName(l.property_id)} — ${months} mois`, recipientName: l.tenant_name,
      });
      if (pr) payLink = buildPaymentUrl(pr.public_token || pr.id);
    }
    const due = nextDueDate(l as any, paidOf(l.id)).toLocaleDateString('fr-FR');
    const msg = `Bonjour ${l.tenant_name},\n\n${overdue.length
      ? `Votre loyer pour « ${propName(l.property_id)} » est en retard (${overdue.map(periodLabel).join(', ')}). Montant dû : ${formatMoney(amount, l.currency)}.`
      : `Rappel : votre loyer de ${formatMoney(l.rent_amount, l.currency)} pour « ${propName(l.property_id)} » est attendu le ${due}.`}\n\n${
      payLink ? `Payer par Mobile Money : ${payLink}\n` : ''}Votre espace locataire : ${portalUrl(l)}\n\nMerci,\n${landlordName}`;
    if (channel === 'whatsapp') {
      const phone = (l.tenant_phone || '').replace(/\D/g, '');
      window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
    } else {
      window.open(`mailto:${l.tenant_email || ''}?subject=${encodeURIComponent('Rappel de loyer')}&body=${encodeURIComponent(msg)}`);
    }
  };

  const renewLease = async (l: Row) => {
    const end = renewEndDate(l.end_date);
    const { error } = await supabase.from('leases').update({ end_date: end, status: 'active' }).eq('id', l.id);
    if (error) return toast.error(error.message);
    toast.success(`Bail renouvelé jusqu'au ${new Date(end).toLocaleDateString('fr-FR')}`); load();
  };

  const printReceipt = (p: Row) => {
    const l = leaseById(p.lease_id);
    printDocument('Quittance', receiptHtml({
      number: p.receipt_number || p.id.slice(0, 8), landlord: landlordName, tenant: l?.tenant_name || '',
      property: propName(l?.property_id), period: p.period, amount: p.amount, currency: p.currency,
      paidAt: new Date(p.paid_at).toLocaleDateString('fr-FR'), method: p.method,
    }));
  };

  const addPhoto = async (file?: File) => {
    if (!file || !inspDlg) return;
    const url = await uploadFile(file, 'watermark');
    if (url) setInspDlg({ ...inspDlg, photos: [...(inspDlg.photos || []), url] });
  };

  const setAppStatus = async (a: Row, status: string) => {
    const { error } = await supabase.from('rental_applications').update({ status }).eq('id', a.id);
    if (error) return toast.error(error.message);
    toast.success(status === 'accepted' ? 'Candidature acceptée' : 'Candidature refusée'); load();
  };
  const leaseFromApp = (a: Row) => {
    const prop = properties.find((p) => p.id === a.property_id);
    setLeaseDlg({
      property_id: a.property_id, tenant_name: a.applicant_name, tenant_email: a.applicant_email, tenant_phone: a.applicant_phone || '',
      rent_amount: prop?.default_rent || 0, currency: prop?.currency || 'USD', due_day: 5, start_date: today(), end_date: renewEndDate(null),
      auto_renew: true, deposit_amount: 0, deposit_status: 'pending', status: 'active', terms: '',
    });
  };
  const [writing, setWriting] = useState(false);
  const writeListing = async () => {
    if (!propDlg) return;
    setWriting(true);
    const { data, error } = await supabase.functions.invoke('rental-listing-writer', { body: {
      type: propDlg.property_type, city: propDlg.city, address: propDlg.address, bedrooms: propDlg.bedrooms ? Number(propDlg.bedrooms) : null,
      rent: Number(propDlg.default_rent || 0), currency: propDlg.currency, features: propDlg.features || '', name: propDlg.name,
    } });
    setWriting(false);
    if (error || !data?.ok) {
      let msg = data?.error; try { msg = msg || (await (error as any)?.context?.json())?.error; } catch { /* ignore */ }
      return toast.error(msg || 'Rédaction impossible');
    }
    setPropDlg((d) => d ? { ...d, name: data.title || d.name, description: data.description } : d);
    toast.success('Annonce rédigée — relisez-la avant de publier');
  };
  const addPhotos = async (files: FileList | null) => {
    if (!files || !propDlg) return;
    const urls: string[] = [];
    for (const f of Array.from(files).slice(0, 8)) { const u = await uploadFile(f, 'watermark'); if (u) urls.push(u); }
    setPropDlg((d) => d ? { ...d, photos: [...(d.photos || []), ...urls].slice(0, 10) } : d);
  };

  const newLease = (property_id = '') => {
    const prop = properties.find((p) => p.id === property_id);
    setLeaseDlg({
      property_id, tenant_name: '', tenant_email: '', tenant_phone: '', rent_amount: prop?.default_rent || 0,
      currency: prop?.currency || 'USD', due_day: 5, start_date: today(), end_date: renewEndDate(null), auto_renew: true,
      deposit_amount: 0, deposit_status: 'pending', status: 'active', terms: '',
    });
  };

  if (!isOnline) {
    return <Card className="rounded-xl"><CardContent className="p-6 text-center text-muted-foreground">La gestion des loyers nécessite une connexion Internet.</CardContent></Card>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Building2 className="w-6 h-6 text-primary" /> Gestion des loyers</h1>
          <p className="text-sm text-muted-foreground">Biens, baux, paiements Mobile Money, quittances et états des lieux.</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" className="rounded-xl" onClick={() => setPropDlg({ name: '', property_type: 'appartement', currency: 'USD', default_rent: 0 })}><Plus className="w-4 h-4 mr-1" />Bien</Button>
          <Button className="rounded-xl" onClick={() => {
            if (properties.length) { newLease(properties[0]?.id); return; }
            toast.info('Ajoutez d’abord le logement à louer, puis votre locataire.');
            setPropDlg({ name: '', property_type: 'appartement', currency: 'USD', default_rent: 0 });
          }}><Plus className="w-4 h-4 mr-1" />Ajouter un locataire</Button>
        </div>
      </div>

      <Card className="rounded-xl border-primary/30"><CardContent className="p-4 flex flex-col sm:flex-row sm:items-end gap-3">
        <div className="flex-1">
          <Label className="flex items-center gap-1"><Smartphone className="w-4 h-4" />Mon numéro Mobile Money pour recevoir les loyers</Label>
          <p className="text-xs text-muted-foreground mb-1">Les loyers payés par vos locataires via le lien de paiement arrivent directement sur ce numéro.</p>
          <Input value={payoutPhone} onChange={(e) => setPayoutPhone(e.target.value)} placeholder="243..." inputMode="tel" />
        </div>
        <Button className="rounded-xl" onClick={savePayout} disabled={savingPayout}>{savingPayout ? 'Enregistrement…' : 'Enregistrer'}</Button>
      </CardContent></Card>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Biens', value: properties.length, icon: HomeIcon },
          { label: 'Baux actifs', value: stats.active, icon: Users },
          { label: 'Encaissé ce mois', value: fmtMap(stats.collected), icon: Wallet },
          { label: `Impayés (${stats.overdueCount} mois)`, value: fmtMap(stats.overdueByCur), icon: AlertTriangle },
        ].map((s) => (
          <Card key={s.label} className="rounded-xl"><CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><s.icon className="w-4 h-4" />{s.label}</div>
            <div className="text-lg font-bold mt-1 break-words">{s.value}</div>
          </CardContent></Card>
        ))}
      </div>

      <Tabs defaultValue="leases">
        <TabsList className="rounded-xl flex-wrap h-auto">
          <TabsTrigger value="leases">Baux</TabsTrigger>
          <TabsTrigger value="properties">Biens</TabsTrigger>
          <TabsTrigger value="payments">Paiements</TabsTrigger>
          <TabsTrigger value="inspections">États des lieux</TabsTrigger>
          <TabsTrigger value="apps">Candidatures{apps.filter((a) => a.status === 'pending').length ? ` (${apps.filter((a) => a.status === 'pending').length})` : ''}</TabsTrigger>
        </TabsList>

        <TabsContent value="leases" className="space-y-3 mt-4">
          {loading ? <p className="text-muted-foreground">Chargement…</p> : !leases.length ? (
            <p className="text-muted-foreground text-sm">{properties.length ? 'Aucun bail. Ajoutez votre premier locataire.' : 'Commencez par ajouter un bien.'}</p>
          ) : leases.map((l) => {
            const overdue = overduePeriods(l as any, paidOf(l.id));
            const left = daysUntil(l.end_date);
            return (
              <Card key={l.id} className="rounded-xl"><CardContent className="p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold">{l.tenant_name} <span className="text-muted-foreground font-normal">· {propName(l.property_id)}</span></div>
                    <div className="text-sm text-muted-foreground">{formatMoney(l.rent_amount, l.currency)} / mois · échéance le {l.due_day} · prochaine : {nextDueDate(l as any, paidOf(l.id)).toLocaleDateString('fr-FR')}</div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {overdue.length ? <Badge variant="destructive">{overdue.length} mois impayé(s)</Badge> : <Badge variant="secondary">À jour</Badge>}
                    {left !== null && left <= 30 && <Badge variant="outline">{left < 0 ? 'Bail expiré' : `Fin dans ${left} j`}</Badge>}
                    {l.tenant_signed_at ? <Badge variant="secondary">Signé</Badge> : <Badge variant="outline">Non signé</Badge>}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" className="rounded-xl" onClick={() => setPayDlg({ lease_id: l.id, period: overdue[0] || periodKey(new Date()), amount: l.rent_amount, paid_at: today(), method: 'mobile_money' })}><Wallet className="w-4 h-4 mr-1" />Encaisser</Button>
                  <Button size="sm" variant="outline" className="rounded-xl" onClick={() => sendReminder(l, 'whatsapp')}><MessageCircle className="w-4 h-4 mr-1" />Rappel WhatsApp</Button>
                  <Button size="sm" variant="outline" className="rounded-xl" onClick={() => sendReminder(l, 'email')}><Mail className="w-4 h-4 mr-1" />Rappel email</Button>
                  <Button size="sm" variant="outline" className="rounded-xl" onClick={() => { navigator.clipboard.writeText(portalUrl(l)); toast.success('Lien de l’espace locataire copié'); }}><Link2 className="w-4 h-4 mr-1" />Lien locataire</Button>
                  <Button size="sm" variant="outline" className="rounded-xl" onClick={() => printDocument('Contrat de bail', leaseHtml(l.terms || '', l.tenant_signature))}><FileText className="w-4 h-4 mr-1" />Contrat de bail</Button>
                  <Button size="sm" variant="outline" className="rounded-xl" onClick={() => renewLease(l)}><RefreshCw className="w-4 h-4 mr-1" />Renouveler 12 mois</Button>
                  <Button size="sm" variant="ghost" className="rounded-xl" onClick={() => setLeaseDlg({ ...l, end_date: l.end_date || '' })}>Modifier</Button>
                  <Button size="sm" variant="ghost" className="rounded-xl text-destructive" onClick={() => remove('leases', l.id)}><Trash2 className="w-4 h-4" /></Button>
                </div>
                <div className="text-xs text-muted-foreground">Garantie : {formatMoney(l.deposit_amount, l.currency)} — {({ pending: 'à percevoir', received: 'perçue', returned: 'restituée', retained: 'retenue' } as Record<string, string>)[l.deposit_status] || l.deposit_status}</div>
              </CardContent></Card>
            );
          })}
        </TabsContent>

        <TabsContent value="properties" className="grid sm:grid-cols-2 gap-3 mt-4">
          {properties.map((p) => (
            <Card key={p.id} className="rounded-xl"><CardContent className="p-4 space-y-2">
              {p.photos?.[0] && <img src={p.photos[0]} alt={p.name} className="w-full h-32 object-cover rounded-lg" />}
              <div className="font-semibold">{p.name} <Badge variant="outline" className="ml-1">{p.property_type}</Badge> {p.is_listed && <Badge className="ml-1">En ligne</Badge>}</div>
              <div className="text-sm text-muted-foreground">{[p.address, p.city].filter(Boolean).join(', ') || 'Adresse non renseignée'}</div>
              <div className="text-sm">Loyer conseillé : {formatMoney(p.default_rent, p.currency)} · {leases.filter((l) => l.property_id === p.id && l.status === 'active').length} bail(s) actif(s)</div>
              <div className="flex gap-2">
                <Button size="sm" className="rounded-xl" onClick={() => newLease(p.id)}><Plus className="w-4 h-4 mr-1" />Bail</Button>
                <Button size="sm" variant="ghost" onClick={() => setPropDlg(p)}>Modifier</Button>
                {p.is_listed && <Button size="sm" variant="ghost" asChild><a href={`/logements/${p.id}`} target="_blank" rel="noreferrer">Voir l'annonce</a></Button>}
                <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove('properties', p.id)}><Trash2 className="w-4 h-4" /></Button>
              </div>
            </CardContent></Card>
          ))}
          {!properties.length && !loading && <p className="text-sm text-muted-foreground">Aucun bien.</p>}
        </TabsContent>

        <TabsContent value="payments" className="space-y-2 mt-4">
          {payments.map((p) => {
            const l = leaseById(p.lease_id);
            return (
              <Card key={p.id} className="rounded-xl"><CardContent className="p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-medium">{l?.tenant_name} · {periodLabel(p.period)}</div>
                  <div className="text-xs text-muted-foreground">{new Date(p.paid_at).toLocaleDateString('fr-FR')} · {p.method === 'mobile_money' ? 'Mobile Money' : p.method} · {p.receipt_number}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold">{formatMoney(p.amount, p.currency)}</span>
                  <Button size="sm" variant="outline" className="rounded-xl" onClick={() => printReceipt(p)}><Receipt className="w-4 h-4 mr-1" />Quittance</Button>
                  <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove('rent_payments', p.id)}><Trash2 className="w-4 h-4" /></Button>
                </div>
              </CardContent></Card>
            );
          })}
          {!payments.length && !loading && <p className="text-sm text-muted-foreground">Aucun paiement enregistré.</p>}
        </TabsContent>

        <TabsContent value="apps" className="space-y-2 mt-4">
          {!apps.length ? <p className="text-sm text-muted-foreground">Aucune candidature. Publiez un bien (Biens → Modifier → « Publier l'annonce ») pour en recevoir.</p> : apps.map((a) => (
            <Card key={a.id} className="rounded-xl"><CardContent className="p-4 space-y-2">
              <div className="flex flex-wrap justify-between gap-2">
                <div className="min-w-0"><div className="font-semibold">{a.applicant_name}</div>
                  <div className="text-xs text-muted-foreground break-all">{propName(a.property_id)} · {a.applicant_phone} · {a.applicant_email}</div></div>
                <Badge variant={a.status === 'accepted' ? 'default' : a.status === 'rejected' ? 'destructive' : 'secondary'}>{({ pending: 'En attente', accepted: 'Acceptée', rejected: 'Refusée', withdrawn: 'Retirée' } as Record<string, string>)[a.status]}</Badge>
              </div>
              {a.message && <p className="text-sm whitespace-pre-line">{a.message}</p>}
              <div className="flex flex-wrap gap-2">
                {a.status === 'pending' && <><Button size="sm" className="rounded-xl" onClick={() => setAppStatus(a, 'accepted')}>Accepter</Button>
                  <Button size="sm" variant="outline" className="rounded-xl" onClick={() => setAppStatus(a, 'rejected')}>Refuser</Button></>}
                {a.status === 'accepted' && <Button size="sm" className="rounded-xl" onClick={() => leaseFromApp(a)}><Plus className="w-4 h-4 mr-1" />Créer le bail</Button>}
                {a.applicant_phone && <Button size="sm" variant="ghost" asChild><a href={`https://wa.me/${a.applicant_phone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer">WhatsApp</a></Button>}
              </div>
            </CardContent></Card>
          ))}
        </TabsContent>

        <TabsContent value="inspections" className="space-y-3 mt-4">
          <Button className="rounded-xl" disabled={!leases.length} onClick={() => setInspDlg({ lease_id: leases[0]?.id, inspection_type: 'entry', inspection_date: today(), general_condition: 'bon', notes: '', photos: [] })}><ClipboardCheck className="w-4 h-4 mr-1" />Nouvel état des lieux</Button>
          {inspections.map((i) => {
            const l = leaseById(i.lease_id);
            return (
              <Card key={i.id} className="rounded-xl"><CardContent className="p-4 space-y-2">
                <div className="flex justify-between gap-2 flex-wrap">
                  <div className="font-medium">{i.inspection_type === 'entry' ? 'Entrée' : 'Sortie'} · {l?.tenant_name} · {propName(l?.property_id)}</div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">{new Date(i.inspection_date).toLocaleDateString('fr-FR')} · état {i.general_condition}
                    <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove('property_inspections', i.id)}><Trash2 className="w-4 h-4" /></Button></div>
                </div>
                {i.notes && <p className="text-sm whitespace-pre-wrap">{i.notes}</p>}
                <div className="flex gap-2 flex-wrap">{(i.photos || []).map((u: string) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="Photo état des lieux" className="w-20 h-20 object-cover rounded-xl" /></a>)}</div>
              </CardContent></Card>
            );
          })}
        </TabsContent>
      </Tabs>

      {/* Property dialog */}
      <Dialog open={!!propDlg} onOpenChange={(o) => !o && setPropDlg(null)}>
        <DialogContent className="rounded-xl"><DialogHeader><DialogTitle>{propDlg?.id ? 'Modifier le bien' : 'Nouveau bien'}</DialogTitle></DialogHeader>
          {propDlg && <div className="space-y-3">
            <div><Label>Nom *</Label><Input value={propDlg.name} onChange={(e) => setPropDlg({ ...propDlg, name: e.target.value })} placeholder="Appartement A2" /></div>
            <div><Label>Type</Label>
              <Select value={propDlg.property_type} onValueChange={(v) => setPropDlg({ ...propDlg, property_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{['appartement', 'maison', 'studio', 'chambre', 'bureau', 'magasin', 'entrepôt', 'terrain'].map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Adresse</Label><Input value={propDlg.address || ''} onChange={(e) => setPropDlg({ ...propDlg, address: e.target.value })} /></div>
              <div><Label>Ville</Label><Input value={propDlg.city || ''} onChange={(e) => setPropDlg({ ...propDlg, city: e.target.value })} /></div>
              <div><Label>Loyer conseillé</Label><Input type="number" value={propDlg.default_rent} onChange={(e) => setPropDlg({ ...propDlg, default_rent: e.target.value })} /></div>
              <div><Label>Devise</Label><CurrencySelect value={propDlg.currency} onChange={(v) => setPropDlg({ ...propDlg, currency: v })} /></div>
            </div>
            <div className="rounded-xl border p-3 space-y-3">
              <div className="flex items-center justify-between gap-2"><div><Label>Publier l'annonce</Label><p className="text-xs text-muted-foreground">Visible sur la page publique « Logements à louer »</p></div>
                <Switch checked={!!propDlg.is_listed} onCheckedChange={(v) => setPropDlg({ ...propDlg, is_listed: v })} /></div>
              <div className="grid grid-cols-2 gap-2">
                <div><Label>Chambres</Label><Input type="number" value={propDlg.bedrooms ?? ''} onChange={(e) => setPropDlg({ ...propDlg, bedrooms: e.target.value })} /></div>
                <div><Label>Disponible le</Label><Input type="date" value={propDlg.available_from || ''} onChange={(e) => setPropDlg({ ...propDlg, available_from: e.target.value })} /></div>
              </div>
              <div className="rounded-lg bg-primary/5 p-3 space-y-2">
                <Label>Caractéristiques du logement</Label>
                <Textarea value={propDlg.features || ''} onChange={(e) => setPropDlg({ ...propDlg, features: e.target.value })} placeholder="Ex : 2 salons, cuisine équipée, eau courante, groupe électrogène, parking, proche marché…" />
                <Button type="button" size="sm" variant="secondary" className="rounded-xl" disabled={writing} onClick={writeListing}><Sparkles className="w-4 h-4 mr-1" />{writing ? 'Rédaction…' : "Rédiger l'annonce avec l'IA"}</Button>
              </div>
              <div><Label>Description</Label><Textarea rows={6} value={propDlg.description || ''} onChange={(e) => setPropDlg({ ...propDlg, description: e.target.value })} placeholder="Quartier, eau, électricité, parking…" /></div>
              <div><Label>Photos</Label><Input type="file" accept="image/*" multiple disabled={uploading} onChange={(e) => addPhotos(e.target.files)} />
                {!!propDlg.photos?.length && <div className="flex gap-2 mt-2 flex-wrap">{propDlg.photos.map((u: string) => (
                  <button key={u} type="button" title="Retirer" onClick={() => setPropDlg({ ...propDlg, photos: propDlg.photos.filter((x: string) => x !== u) })} className="w-16 h-16 rounded-lg overflow-hidden border"><img src={u} alt="" className="w-full h-full object-cover" /></button>
                ))}</div>}</div>
            </div>
          </div>}
          <DialogFooter><Button className="rounded-xl" onClick={saveProperty}>Enregistrer</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Lease dialog */}
      <Dialog open={!!leaseDlg} onOpenChange={(o) => !o && setLeaseDlg(null)}>
        <DialogContent className="rounded-xl max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>{leaseDlg?.id ? 'Modifier le bail' : 'Nouveau bail'}</DialogTitle></DialogHeader>
          {leaseDlg && <div className="space-y-3">
            <div><Label>Bien *</Label>
              <Select value={leaseDlg.property_id} onValueChange={(v) => setLeaseDlg({ ...leaseDlg, property_id: v })}>
                <SelectTrigger><SelectValue placeholder="Choisir" /></SelectTrigger>
                <SelectContent>{properties.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
              </Select></div>
            <div><Label>Locataire *</Label><Input value={leaseDlg.tenant_name} onChange={(e) => setLeaseDlg({ ...leaseDlg, tenant_name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Téléphone (WhatsApp)</Label><Input value={leaseDlg.tenant_phone || ''} onChange={(e) => setLeaseDlg({ ...leaseDlg, tenant_phone: e.target.value })} placeholder="243..." /></div>
              <div><Label>Email</Label><Input type="email" value={leaseDlg.tenant_email || ''} onChange={(e) => setLeaseDlg({ ...leaseDlg, tenant_email: e.target.value })} /></div>
              <div><Label>Loyer mensuel</Label><Input type="number" value={leaseDlg.rent_amount} onChange={(e) => setLeaseDlg({ ...leaseDlg, rent_amount: e.target.value })} /></div>
              <div><Label>Devise</Label><CurrencySelect value={leaseDlg.currency} onChange={(v) => setLeaseDlg({ ...leaseDlg, currency: v })} /></div>
              <div><Label htmlFor="lease-due-day">Jour d'échéance</Label><Input id="lease-due-day" type="number" min={1} max={31} readOnly={!!leaseDlg.rent_paid_on && guaranteeMonths(leaseDlg) > 0} value={leaseDlg.rent_paid_on && guaranteeMonths(leaseDlg) > 0 ? Number(leaseDlg.rent_paid_on.slice(-2)) : leaseDlg.due_day} onChange={(e) => setLeaseDlg({ ...leaseDlg, due_day: e.target.value })} /></div>
              <div><Label htmlFor="lease-guarantee">Garantie (mois)</Label><Input id="lease-guarantee" type="number" min={0} max={120} step={1} value={guaranteeMonths(leaseDlg)} onChange={(e) => setLeaseDlg({ ...leaseDlg, guarantee_months: Number(e.target.value) })} /></div>
              <div><Label htmlFor="lease-paid-on">Date de paiement du loyer</Label><Input id="lease-paid-on" type="date" value={leaseDlg.rent_paid_on || ''} onChange={e => setLeaseDlg({ ...leaseDlg, rent_paid_on: e.target.value || null })} /></div>
              <div><Label htmlFor="lease-guarantee-total">Montant total de garantie</Label><Input id="lease-guarantee-total" readOnly value={formatMoney(guaranteeSchedule({ ...leaseDlg, rent_amount: Number(leaseDlg.rent_amount), guarantee_months: guaranteeMonths(leaseDlg) }).total, leaseDlg.currency)} /></div>
              <div className="col-span-2"><Label htmlFor="lease-guarantee-due">Échéance de garantie</Label><Input id="lease-guarantee-due" type="date" readOnly value={guaranteeSchedule({ ...leaseDlg, rent_amount: Number(leaseDlg.rent_amount), guarantee_months: guaranteeMonths(leaseDlg) }).dueDate || ''} /></div>
              <div><Label>Début du bail</Label><Input type="date" value={leaseDlg.start_date} onChange={e => setLeaseDlg({ ...leaseDlg, start_date: e.target.value })} /></div>
              <div><Label>Fin du bail</Label><Input type="date" value={leaseDlg.end_date || ''} onChange={(e) => setLeaseDlg({ ...leaseDlg, end_date: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Statut garantie</Label>
                <Select value={leaseDlg.deposit_status} onValueChange={(v) => setLeaseDlg({ ...leaseDlg, deposit_status: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="pending">À percevoir</SelectItem><SelectItem value="received">Perçue</SelectItem><SelectItem value="returned">Restituée</SelectItem><SelectItem value="retained">Retenue</SelectItem></SelectContent>
                </Select></div>
              <div><Label>Statut du bail</Label>
                <Select value={leaseDlg.status} onValueChange={(v) => setLeaseDlg({ ...leaseDlg, status: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="active">Actif</SelectItem><SelectItem value="ended">Terminé</SelectItem></SelectContent>
                </Select></div>
            </div>
            <div className="flex items-center gap-2"><Switch checked={leaseDlg.auto_renew} onCheckedChange={(v) => setLeaseDlg({ ...leaseDlg, auto_renew: v })} /><Label>Renouvellement prévu à l'échéance</Label></div>
            <div><Label>Contrat de bail</Label>
              <Textarea rows={8} value={leaseDlg.terms || ''} onChange={(e) => setLeaseDlg({ ...leaseDlg, terms: e.target.value })} placeholder="Laissez vide pour générer automatiquement le contrat type." /></div>
            <p className="text-xs text-muted-foreground">Le locataire n’a pas besoin de compte FACELECT : avec son email et son numéro WhatsApp, il reçoit les rappels avant l’échéance et en cas de retard, avec le lien de paiement Mobile Money. S’il a un compte avec cet email, il verra aussi ce bail dans « Mon loyer ».</p>
          </div>}
          <DialogFooter><Button className="rounded-xl" onClick={saveLease}>Enregistrer</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment dialog */}
      <Dialog open={!!payDlg} onOpenChange={(o) => !o && setPayDlg(null)}>
        <DialogContent className="rounded-xl"><DialogHeader><DialogTitle>Encaisser un loyer</DialogTitle></DialogHeader>
          {payDlg && <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Mois (AAAA-MM)</Label><Input type="month" value={payDlg.period} onChange={(e) => setPayDlg({ ...payDlg, period: e.target.value })} /></div>
              <div><Label>Montant</Label><Input type="number" value={payDlg.amount} onChange={(e) => setPayDlg({ ...payDlg, amount: e.target.value })} /></div>
              <div><Label>Date</Label><Input type="date" value={payDlg.paid_at} onChange={(e) => setPayDlg({ ...payDlg, paid_at: e.target.value })} /></div>
              <div><Label>Mode</Label>
                <Select value={payDlg.method} onValueChange={(v) => setPayDlg({ ...payDlg, method: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="mobile_money">Mobile Money</SelectItem><SelectItem value="cash">Espèces</SelectItem><SelectItem value="bank">Virement</SelectItem></SelectContent>
                </Select></div>
            </div>
            <div><Label>Note</Label><Input value={payDlg.notes || ''} onChange={(e) => setPayDlg({ ...payDlg, notes: e.target.value })} /></div>
          </div>}
          <DialogFooter><Button className="rounded-xl" onClick={savePayment}>Enregistrer</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Inspection dialog */}
      <Dialog open={!!inspDlg} onOpenChange={(o) => !o && setInspDlg(null)}>
        <DialogContent className="rounded-xl"><DialogHeader><DialogTitle>État des lieux</DialogTitle></DialogHeader>
          {inspDlg && <div className="space-y-3">
            <div><Label>Bail</Label>
              <Select value={inspDlg.lease_id} onValueChange={(v) => setInspDlg({ ...inspDlg, lease_id: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{leases.map((l) => <SelectItem key={l.id} value={l.id}>{l.tenant_name} · {propName(l.property_id)}</SelectItem>)}</SelectContent>
              </Select></div>
            <div className="grid grid-cols-3 gap-2">
              <div><Label>Type</Label>
                <Select value={inspDlg.inspection_type} onValueChange={(v) => setInspDlg({ ...inspDlg, inspection_type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="entry">Entrée</SelectItem><SelectItem value="exit">Sortie</SelectItem></SelectContent>
                </Select></div>
              <div><Label>Date</Label><Input type="date" value={inspDlg.inspection_date} onChange={(e) => setInspDlg({ ...inspDlg, inspection_date: e.target.value })} /></div>
              <div><Label>État</Label>
                <Select value={inspDlg.general_condition} onValueChange={(v) => setInspDlg({ ...inspDlg, general_condition: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{['neuf', 'bon', 'moyen', 'mauvais'].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select></div>
            </div>
            <div><Label>Observations (pièce par pièce)</Label><Textarea rows={5} value={inspDlg.notes} onChange={(e) => setInspDlg({ ...inspDlg, notes: e.target.value })} /></div>
            <div><Label>Photos</Label><Input type="file" accept="image/*" disabled={uploading} onChange={(e) => addPhoto(e.target.files?.[0])} />
              <div className="flex gap-2 flex-wrap mt-2">{(inspDlg.photos || []).map((u: string) => <img key={u} src={u} alt="" className="w-16 h-16 object-cover rounded-xl" />)}</div></div>
          </div>}
          <DialogFooter><Button className="rounded-xl" disabled={uploading} onClick={saveInspection}>Enregistrer</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <p className="text-xs text-muted-foreground flex items-center gap-1"><Smartphone className="w-3 h-3" />Les rappels incluent un lien de paiement Mobile Money et le lien de l'espace locataire.</p>
    </div>
  );
}

function CurrencySelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger><SelectValue /></SelectTrigger>
      <SelectContent className="max-h-64">{(ALL_CURRENCIES as readonly string[]).map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
    </Select>
  );
}
