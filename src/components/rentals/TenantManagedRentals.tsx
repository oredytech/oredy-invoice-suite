import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Smartphone, Wallet, MessageCircle } from 'lucide-react';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { useTenantRentals } from '@/hooks/useTenantRentals';
import { supabase } from '@/integrations/supabase/client';
import { paidRentalPeriods, type TenantRental } from '@/lib/tenantRentals';
import { formatMoney, overduePeriods, nextDueDate, periodKey, periodLabel, guaranteeSchedule } from '@/lib/rentals';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ALL_CURRENCIES, CURRENCY_CONFIG } from '@/types/invoice';
import { toast } from 'sonner';
import { RentalLandlordShare } from './RentalLandlordShare';
export function TenantManagedRentals() {
  const { user, isOnline } = useOfflineAuth();
  const { rentals, save, publishForSharing } = useTenantRentals();
  const [draft, setDraft] = useState<TenantRental | null>(null);
  const [cash, setCash] = useState<TenantRental | null>(null);
  const [period, setPeriod] = useState(periodKey(new Date()));
  const [transfers, setTransfers] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!user || !isOnline) return;
    const load = async () => { const { data } = await supabase.from('money_transfers').select('*').eq('user_id', user.id).not('tenant_rental_id', 'is', null); setTransfers(data || []); };
    void load();
  }, [user?.id, isOnline]);
  const add = () => {
    if (!user) return;
    const now = new Date().toISOString();
    setDraft({ id: crypto.randomUUID(), user_id: user.id, name: '', address: '', landlord_name: '', landlord_phone: '', landlord_email: '', rent_amount: 0, currency: 'USD', due_day: 1, start_date: now.slice(0, 10), end_date: null, notes: '', payments: [], created_at: now, updated_at: now });
  };
  const submit = async () => {
    if (!draft) return;
    const months = draft.guarantee_months || 0;
    if (!Number.isInteger(months) || months < 0 || months > 120 || (months > 0 && !guaranteeSchedule(draft).dueDate)) return toast.error('Vérifiez la durée de garantie et la date de paiement');
    if (!draft.name.trim() || !draft.landlord_name.trim() || draft.landlord_phone.replace(/\D/g, '').length < 9 || draft.rent_amount <= 0 || !draft.start_date || draft.due_day < 1 || draft.due_day > 31 || (draft.end_date && draft.end_date < draft.start_date)) return toast.error('Vérifiez le logement, le bailleur, le numéro, le montant et les dates');
    if (draft.landlord_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.landlord_email)) return toast.error('Email invalide');
    setBusy(true);
    try { await save({ ...draft, guarantee_months: draft.guarantee_months || 0, rent_paid_on: draft.rent_paid_on || null, due_day: guaranteeSchedule(draft).dueDay || draft.due_day, landlord_phone: draft.landlord_phone.replace(/\D/g, ''), landlord_email: draft.landlord_email || null, updated_at: new Date().toISOString() }); setDraft(null); toast.success(isOnline ? 'Logement enregistré' : 'Logement enregistré hors ligne'); }
    catch { toast.error('Enregistrement impossible'); }
    finally { setBusy(false); }
  };
  const recordCash = async () => {
    if (!cash || !/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return;
    const linked = transfers.filter(t => t.tenant_rental_id === cash.id);
    if (paidRentalPeriods(cash, linked).includes(period)) return toast.error('Ce mois est déjà réglé');
    setBusy(true);
    try { await save({ ...cash, updated_at: new Date().toISOString(), payments: [...cash.payments, { id: crypto.randomUUID(), period, amount: cash.rent_amount, currency: cash.currency, paid_at: new Date().toISOString().slice(0, 10), method: 'Espèces (déclaré par le locataire)' }] }); setCash(null); toast.success('Règlement déclaré enregistré'); }
    catch { toast.error('Enregistrement impossible'); } finally { setBusy(false); }
  };
  return <section className="space-y-4">
    <Button onClick={add}><Plus className="w-4 h-4 mr-2" />Ajouter mon logement</Button>
    {rentals.map(r => {
      const linked = transfers.filter(t => t.tenant_rental_id === r.id);
      const paid = paidRentalPeriods(r, linked);
      const overdue = overduePeriods(r, paid);
      const next = nextDueDate(r, paid);
      const payPeriod = overdue[0] || periodKey(next);
      return <Card key={r.id} className="rounded-xl"><CardContent className="p-4 space-y-3">
        <div className="flex justify-between gap-3"><div className="min-w-0"><h2 className="font-semibold break-words">{r.name}</h2><p className="text-sm text-muted-foreground break-words">{r.address}</p></div><Button size="icon" variant="ghost" aria-label="Modifier le logement" onClick={() => setDraft(r)}><Pencil className="w-4 h-4" /></Button></div>
        <p className="font-semibold break-words">{formatMoney(r.rent_amount, r.currency)} / mois</p>
        <p className="text-sm break-words">Bailleur : {r.landlord_name} · {r.landlord_phone}</p>
        <p className={overdue.length ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}>{overdue.length ? `${overdue.length} mois non réglé(s)` : `Échéance : ${next.toLocaleDateString('fr-FR')}`}</p>
        <div className="flex flex-wrap gap-2"><Button asChild disabled={!isOnline}><Link to={`/transfert?loyer=${r.id}&periode=${payPeriod}`}><Smartphone className="w-4 h-4 mr-2" />Payer le loyer</Link></Button><Button variant="outline" onClick={() => { setCash(r); setPeriod(payPeriod); }}><Wallet className="w-4 h-4 mr-2" />Déclarer un paiement cash</Button><Button variant="ghost" asChild><a href={`https://wa.me/${r.landlord_phone}?text=${encodeURIComponent(`Bonjour ${r.landlord_name}, concernant mon loyer de ${r.name}…`)}`} target="_blank" rel="noreferrer"><MessageCircle className="w-4 h-4 mr-2" />Bailleur</a></Button></div>
        {(r.payments.length > 0 || linked.length > 0) && <details><summary className="cursor-pointer text-sm font-medium">Historique des paiements</summary><div className="space-y-2 mt-2 text-sm">{r.payments.map(p => <p key={p.id}>{periodLabel(p.period)} · {formatMoney(p.amount, p.currency)} · {p.method}</p>)}{linked.map(t => <p key={t.id}>{t.rent_period && periodLabel(t.rent_period)} · {formatMoney(t.payout_amount || t.amount, t.payout_currency || t.currency)} · {t.status === 'completed' ? 'Reçu par le bailleur' : t.status === 'failed' ? 'Échoué' : t.status === 'refunded' ? 'Remboursement déclaré' : 'En cours'}{t.failure_reason ? ` — ${t.failure_reason}` : ''}</p>)}</div></details>}
        <RentalLandlordShare rental={r} publish={publishForSharing} />
      </CardContent></Card>;
    })}
    <Dialog open={!!draft} onOpenChange={open => { if (!open) setDraft(null); }}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Mon logement loué</DialogTitle></DialogHeader>{draft && <form className="space-y-3" onSubmit={e => { e.preventDefault(); void submit(); }}>
      {([['name','Nom du logement'],['address','Adresse'],['landlord_name','Nom du bailleur'],['landlord_phone','Numéro Mobile Money / WhatsApp du bailleur'],['landlord_email','Email du bailleur']] as const).map(([key,label]) => <div key={key}><Label htmlFor={`rental-${key}`}>{label}</Label><Input id={`rental-${key}`} value={draft[key] || ''} onChange={e => setDraft({ ...draft, [key]: e.target.value })} type={key === 'landlord_email' ? 'email' : key === 'landlord_phone' ? 'tel' : 'text'} /></div>)}
      <div className="grid grid-cols-2 gap-3"><div><Label htmlFor="rent-amount">Loyer mensuel</Label><Input id="rent-amount" type="number" min="0.01" step="any" value={draft.rent_amount || ''} onChange={e => setDraft({ ...draft, rent_amount: Number(e.target.value) })} /></div><div><Label>Devise</Label><Select value={draft.currency} onValueChange={currency => setDraft({ ...draft, currency })}><SelectTrigger aria-label="Devise du loyer" className="bg-background text-foreground"><SelectValue /></SelectTrigger><SelectContent className="bg-popover text-popover-foreground max-h-72">{ALL_CURRENCIES.map(code => <SelectItem key={code} value={code} className="text-popover-foreground">{code} — {CURRENCY_CONFIG[code].name}</SelectItem>)}</SelectContent></Select></div></div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label htmlFor="rent-guarantee">Garantie (mois)</Label><Input id="rent-guarantee" type="number" min="0" max="120" step="1" value={draft.guarantee_months || 0} onChange={e => setDraft({ ...draft, guarantee_months: Number(e.target.value) })} /></div>
        <div><Label htmlFor="rent-paid-on">Date de paiement du loyer</Label><Input id="rent-paid-on" type="date" value={draft.rent_paid_on || ''} required={!!draft.guarantee_months} onChange={e => setDraft({ ...draft, rent_paid_on: e.target.value || null })} /></div>
        <div><Label htmlFor="rent-guarantee-total">Montant total de garantie</Label><Input id="rent-guarantee-total" readOnly value={formatMoney(guaranteeSchedule(draft).total, draft.currency)} /></div>
        <div><Label htmlFor="rent-guarantee-due">Échéance de garantie</Label><Input id="rent-guarantee-due" type="date" readOnly value={guaranteeSchedule(draft).dueDate || ''} /></div>
      </div>
      <div><Label htmlFor="due-day">Jour d’échéance (1 à 31)</Label><Input id="due-day" type="number" min="1" max="31" readOnly={!!guaranteeSchedule(draft).dueDay} value={guaranteeSchedule(draft).dueDay || draft.due_day} onChange={e => setDraft({ ...draft, due_day: Number(e.target.value) })} /></div>
      <div className="grid grid-cols-2 gap-3"><div><Label htmlFor="rent-start">Début du bail</Label><Input id="rent-start" type="date" value={draft.start_date} onChange={e => setDraft({ ...draft, start_date: e.target.value })} /></div><div><Label htmlFor="rent-end">Fin du bail</Label><Input id="rent-end" type="date" value={draft.end_date || ''} onChange={e => setDraft({ ...draft, end_date: e.target.value || null })} /></div></div>
      <Button type="submit" disabled={busy} className="w-full">Enregistrer le logement</Button>
    </form>}</DialogContent></Dialog>
    <Dialog open={!!cash} onOpenChange={open => { if (!open) setCash(null); }}><DialogContent><DialogHeader><DialogTitle>Déclarer un paiement en espèces</DialogTitle></DialogHeader><Label htmlFor="cash-period">Mois réglé</Label><Input id="cash-period" type="month" value={period} onChange={e => setPeriod(e.target.value)} /><p>{cash && formatMoney(cash.rent_amount, cash.currency)}</p><Button onClick={recordCash} disabled={busy}>Confirmer mon règlement en espèces</Button></DialogContent></Dialog>
  </section>;
}
