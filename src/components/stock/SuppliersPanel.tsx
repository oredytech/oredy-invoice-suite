import { PhoneInput } from '@/components/common/PhoneInput';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Loader2, Mail, Plus, Trash2, Truck, UserCheck, WifiOff, X } from 'lucide-react';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import type { Product } from '@/hooks/useProducts';
import { rankProducts } from '@/lib/productMatch';
import { DELIVERY_STATUS_LABEL, deliveryProgress, validateReceivedQuantity, type DeliveryStatus } from '@/lib/suppliers';

type Supplier = { id: string; name: string; email: string; phone: string | null; supplier_user_id: string | null; is_active: boolean; linked_at: string | null };
type Delivery = {
  id: string; supplier_id: string; product_name: string; description: string | null; sku: string | null; unit: string;
  quantity: number; unit_cost: number; suggested_price: number | null; currency: string; status: DeliveryStatus;
  received_quantity: number | null; product_id: string | null; review_note: string | null; created_at: string;
};
const NEW = '__new__';
const fmt = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });

async function sendInvite(supplierId: string) {
  const { error } = await supabase.functions.invoke('notify-supplier', { body: { supplierId } });
  if (error) {
    const details = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
    const domainUnverified = details?.status === 403 && String(details?.details || '').includes('domain is not verified');
    throw new Error(domainUnverified
      ? 'Le domaine facelect.com doit être vérifié dans le compte Resend relié à FACELECT avant l’envoi des invitations.'
      : details?.details ? `${details.error} : ${details.details}` : details?.error || 'Envoi de l’invitation impossible');
  }
}

export default function SuppliersPanel({ products, onStockChanged, onPendingCount }: { products: Product[]; onStockChanged: () => void; onPendingCount?: (n: number) => void }) {
  const { user, isOnline } = useOfflineAuth();
  const online = isOnline && !user?.isOffline;
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [sold, setSold] = useState<Record<string, number>>({});
  const [sentInvites, setSentInvites] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '' });
  const [busy, setBusy] = useState<string | null>(null);
  const [review, setReview] = useState<Delivery | null>(null);
  const [rv, setRv] = useState({ qty: 0, price: '' as number | '', productId: NEW, note: '' });

  const load = useCallback(async () => {
    if (!user || !online) { setLoading(false); return; }
    setLoading(true);
    const [s, d, x, invites] = await Promise.all([
      supabase.from('suppliers').select('id, name, email, phone, supplier_user_id, is_active, linked_at').eq('owner_id', user.id).order('created_at'),
      supabase.from('supplier_deliveries').select('*').eq('owner_id', user.id).order('created_at', { ascending: false }).limit(300),
      supabase.rpc('shop_supplier_sales'),
      supabase.from('supplier_invite_log').select('supplier_id').eq('owner_id', user.id),
    ]);
    const loadError = s.error || d.error || invites.error;
    if (loadError) toast.error(loadError.message);
    setSentInvites(new Set((invites.data || []).map(i => i.supplier_id)));
    setSuppliers((s.data as Supplier[]) || []);
    setDeliveries((d.data as unknown as Delivery[]) || []);
    setSold(Object.fromEntries(((x.data as { delivery_id: string; sold: number }[]) || []).map(r => [r.delivery_id, r.sold])));
    setLoading(false);
  }, [user?.id, online]);

  useEffect(() => { void load(); }, [load]);
  const pending = deliveries.filter(d => d.status === 'pending');
  useEffect(() => { onPendingCount?.(pending.length); }, [pending.length]);

  const addSupplier = async () => {
    if (!user || busy) return;
    const name = form.name.trim(); const email = form.email.trim().toLowerCase();
    if (!name) { toast.error('Entrez le nom du fournisseur'); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { toast.error('Entrez une adresse email valide'); return; }
    if (email === (user.email || '').toLowerCase()) { toast.error('Utilisez l’email du fournisseur, pas le vôtre'); return; }
    setBusy('add');
    try {
      const { data, error } = await supabase.from('suppliers').insert({ owner_id: user.id, name, email, phone: form.phone.trim() || null }).select('id').single();
      if (error) throw error.code === '23505' ? new Error('Ce fournisseur est déjà dans votre liste') : error;
      try { await sendInvite(data.id); toast.success(`Invitation envoyée à ${email}`); }
      catch (e: any) { toast.warning(`Fournisseur ajouté, mais l’email n’est pas parti : ${e.message}`); }
      setAdding(false); setForm({ name: '', email: '', phone: '' });
      void load();
    } catch (e: any) {
      toast.error(e?.message || 'Ajout impossible');
    } finally { setBusy(null); }
  };

  const resend = async (s: Supplier) => {
    setBusy(s.id);
    try { await sendInvite(s.id); setSentInvites(prev => new Set([...prev, s.id])); toast.success(`Invitation renvoyée à ${s.email}`); }
    catch (e: any) { toast.error(e.message); }
    finally { setBusy(null); }
  };

  const toggle = async (s: Supplier, is_active: boolean) => {
    const { error } = await supabase.from('suppliers').update({ is_active }).eq('id', s.id);
    if (error) toast.error(error.message); else setSuppliers(list => list.map(x => x.id === s.id ? { ...x, is_active } : x));
  };

  const remove = async (s: Supplier) => {
    if (!confirm(`Retirer « ${s.name} » ? Ses dépôts en attente seront supprimés. Les produits déjà en stock restent.`)) return;
    const { error } = await supabase.from('suppliers').delete().eq('id', s.id);
    if (error) toast.error(error.message); else { toast.success('Fournisseur retiré'); void load(); }
  };

  const openReview = (d: Delivery) => {
    const best = rankProducts({ product_name: d.product_name, keywords: d.sku ? [d.sku] : [] }, products.filter(p => p.isActive), 1)[0];
    const match = best && best.score >= 0.6 ? best.product : null;
    setRv({ qty: d.quantity, price: d.suggested_price ?? match?.price ?? '', productId: match?.id || NEW, note: '' });
    setReview(d);
  };

  const candidates = useMemo(() => review
    ? rankProducts({ product_name: review.product_name, keywords: review.sku ? [review.sku] : [] }, products.filter(p => p.isActive), 8).map(r => r.product)
    : [], [review, products]);
  const linked = rv.productId !== NEW ? products.find(p => p.id === rv.productId) : null;

  const decide = async (accept: boolean) => {
    if (!review || busy) return;
    if (accept) {
      const err = validateReceivedQuantity(rv.qty, review.quantity);
      if (err) { toast.error(err); return; }
    }
    if (!accept && !confirm('Refuser cette livraison ? Le fournisseur verra le refus et votre note.')) return;
    setBusy(review.id);
    try {
      const { error } = await supabase.rpc('review_supplier_delivery', {
        p_id: review.id, p_accept: accept, p_received_qty: accept ? rv.qty : undefined,
        p_sale_price: accept && rv.price !== '' ? Number(rv.price) : undefined,
        p_product_id: accept && rv.productId !== NEW ? rv.productId : undefined,
        p_note: rv.note.trim() || undefined,
      });
      if (error) throw error;
      toast.success(accept ? `${rv.qty} ${review.unit} ajouté${rv.qty > 1 ? 's' : ''} au stock` : 'Livraison refusée');
      setReview(null);
      void load();
      if (accept) onStockChanged();
    } catch (e: any) {
      toast.error(e?.message || 'Validation impossible');
    } finally { setBusy(null); }
  };

  if (!online) {
    return <Card className="rounded-xl"><CardContent className="py-10 text-center text-muted-foreground space-y-2"><WifiOff className="w-10 h-10 mx-auto opacity-50" /><p>Connectez-vous à internet pour gérer vos fournisseurs et valider leurs livraisons.</p></CardContent></Card>;
  }
  if (loading) return <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>;

  const byId = Object.fromEntries(suppliers.map(s => [s.id, s]));
  const history = deliveries.filter(d => d.status !== 'pending');

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="text-sm text-muted-foreground">Vos fournisseurs déposent leurs produits ; vous validez la réception avant l’entrée en stock. Ils reçoivent un résumé de leurs ventes chaque jour.</p>
        <Button className="gap-2 shrink-0" onClick={() => setAdding(true)}><Plus className="w-4 h-4" /> Inviter un fournisseur</Button>
      </div>

      <Card className="rounded-xl border-0 shadow-md">
        <CardHeader className="pb-2"><CardTitle className="text-base">Livraisons à valider {pending.length > 0 && <Badge className="ml-2">{pending.length}</Badge>}</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {!pending.length && <p className="text-sm text-muted-foreground">Aucune livraison en attente.</p>}
          {pending.map(d => (
            <div key={d.id} className="rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium break-words">{d.product_name}</p>
                <p className="text-xs text-muted-foreground">{byId[d.supplier_id]?.name || 'Fournisseur'} · {d.quantity} {d.unit} · {fmt(Number(d.unit_cost))} {d.currency}/u{d.suggested_price != null ? ` · vente conseillée ${fmt(Number(d.suggested_price))}` : ''}</p>
              </div>
              <Button size="sm" className="gap-1 shrink-0" onClick={() => openReview(d)}><Check className="w-4 h-4" /> Vérifier la réception</Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="rounded-xl border-0 shadow-md">
        <CardHeader className="pb-2"><CardTitle className="text-base">Mes fournisseurs</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {!suppliers.length && <p className="text-sm text-muted-foreground">Invitez vos fournisseurs : ils créent un compte FACELECT avec leur email et déposent leurs produits eux-mêmes.</p>}
          {suppliers.map(s => {
            const mine = deliveries.filter(d => d.supplier_id === s.id && d.status === 'received');
            const rec = mine.reduce((a, d) => a + deliveryProgress({ ...d, sold: sold[d.id] }).received, 0);
            const so = mine.reduce((a, d) => a + deliveryProgress({ ...d, sold: sold[d.id] }).sold, 0);
            return (
              <div key={s.id} className="rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium flex items-center gap-2 flex-wrap"><Truck className="w-4 h-4 text-primary" /> {s.name}
                    {s.supplier_user_id ? <Badge variant="secondary" className="gap-1"><UserCheck className="w-3 h-3" /> Compte relié</Badge> : <Badge variant="outline">{sentInvites.has(s.id) ? 'Invitation envoyée' : 'Invitation non envoyée'}</Badge>}
                  </p>
                  <p className="text-xs text-muted-foreground break-all">{s.email}{s.phone ? ` · ${s.phone}` : ''} · {so} vendu{so > 1 ? 's' : ''} sur {rec} reçu{rec > 1 ? 's' : ''}</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Label htmlFor={`sup-${s.id}`} className="text-xs">Actif</Label>
                  <Switch id={`sup-${s.id}`} checked={s.is_active} onCheckedChange={v => void toggle(s, v)} />
                  {!s.supplier_user_id && <Button size="sm" variant="outline" className="gap-1" disabled={busy === s.id} onClick={() => void resend(s)}><Mail className="w-3 h-3" /> Renvoyer</Button>}
                  <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" aria-label={`Retirer ${s.name}`} onClick={() => void remove(s)}><Trash2 className="w-4 h-4" /></Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {history.length > 0 && (
        <Card className="rounded-xl border-0 shadow-md">
          <CardHeader className="pb-2"><CardTitle className="text-base">Suivi des dépôts</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {history.map(d => {
              const p = deliveryProgress({ ...d, sold: sold[d.id] });
              return (
                <div key={d.id} className="rounded-xl border p-3 space-y-2">
                  <div className="flex flex-wrap justify-between gap-2">
                    <div className="min-w-0"><p className="font-medium break-words">{d.product_name}</p><p className="text-xs text-muted-foreground">{byId[d.supplier_id]?.name || 'Fournisseur'}</p></div>
                    <Badge variant={d.status === 'rejected' ? 'destructive' : 'secondary'}>{DELIVERY_STATUS_LABEL[d.status]}</Badge>
                  </div>
                  {d.status === 'received' && <><Progress value={p.percent} aria-label={`${p.percent}% vendus`} /><p className="text-xs text-muted-foreground">{p.sold} vendu{p.sold > 1 ? 's' : ''} / {p.received} reçu{p.received > 1 ? 's' : ''} · reste {p.remaining}</p></>}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Inviter un fournisseur</DialogTitle><DialogDescription>Il recevra un email pour créer son compte FACELECT avec cette adresse.</DialogDescription></DialogHeader>
          <form className="space-y-3" onSubmit={e => { e.preventDefault(); void addSupplier(); }}>
            <div className="space-y-2"><Label htmlFor="sup-name">Nom *</Label><Input id="sup-name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Ex. Ets Mwamba" /></div>
            <div className="space-y-2"><Label htmlFor="sup-email">Email *</Label><Input id="sup-email" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
            <div className="space-y-2"><Label htmlFor="sup-phone">Téléphone</Label><PhoneInput id="sup-phone" value={form.phone} onValueChange={v => setForm(f => ({ ...f, phone: v }))} /></div>
            <div className="flex gap-2"><Button type="button" variant="outline" className="flex-1" onClick={() => setAdding(false)}>Annuler</Button><Button type="submit" className="flex-1" disabled={busy === 'add'}>{busy === 'add' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Inviter'}</Button></div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!review} onOpenChange={o => { if (!o) setReview(null); }}>
        <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
          <DialogHeader><DialogTitle>Vérifier la réception</DialogTitle><DialogDescription>{review?.product_name} — annoncé : {review?.quantity} {review?.unit}</DialogDescription></DialogHeader>
          {review && (
            <div className="space-y-3">
              <div className="space-y-2"><Label>Ajouter à</Label>
                <Select value={rv.productId} onValueChange={productId => { const p = products.find(x => x.id === productId); setRv({ ...rv, productId, price: rv.price === '' && p ? p.price : rv.price }); }}>
                  <SelectTrigger aria-label="Produit du stock"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NEW}>Nouveau produit « {review.product_name} »</SelectItem>
                    {candidates.map(p => <SelectItem key={p.id} value={p.id}>{p.name} · stock {p.quantityInStock}</SelectItem>)}
                  </SelectContent>
                </Select>
                {linked && linked.currency !== review.currency && <p className="text-xs text-destructive">Attention : ce produit est en {linked.currency} et la livraison en {review.currency}. Le prix d’achat sera enregistré tel quel.</p>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2"><Label htmlFor="rv-qty">Quantité reçue</Label><Input id="rv-qty" type="number" min={1} max={review.quantity} value={rv.qty || ''} onChange={e => setRv({ ...rv, qty: Number(e.target.value) })} /></div>
                <div className="space-y-2"><Label htmlFor="rv-price">Prix de vente ({linked?.currency || review.currency})</Label><Input id="rv-price" type="number" min={0} step="any" value={rv.price} onChange={e => setRv({ ...rv, price: e.target.value === '' ? '' : Number(e.target.value) })} /></div>
              </div>
              <div className="rounded-xl bg-muted/60 p-3 text-sm space-y-1">
                <div className="flex justify-between gap-2"><span>Coût de la livraison</span><strong>{fmt(rv.qty * Number(review.unit_cost))} {review.currency}</strong></div>
                {linked && <div className="flex justify-between gap-2"><span>Stock</span><span>{linked.quantityInStock} → <strong>{linked.quantityInStock + (rv.qty || 0)}</strong></span></div>}
                {rv.price !== '' && Number(review.unit_cost) > 0 && <div className="flex justify-between gap-2"><span>Marge par unité</span><span>{fmt(Number(rv.price) - Number(review.unit_cost))} {review.currency}</span></div>}
              </div>
              <div className="space-y-2"><Label htmlFor="rv-note">Note pour le fournisseur (facultatif)</Label><Input id="rv-note" value={rv.note} onChange={e => setRv({ ...rv, note: e.target.value })} placeholder="Ex. 2 cartons abîmés" /></div>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1 gap-1 text-destructive" disabled={busy === review.id} onClick={() => void decide(false)}><X className="w-4 h-4" /> Refuser</Button>
                <Button className="flex-1 gap-1" disabled={busy === review.id} onClick={() => void decide(true)}>{busy === review.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Check className="w-4 h-4" /> Valider et ajouter au stock</>}</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
