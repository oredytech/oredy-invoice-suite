import { useCallback, useEffect, useState } from 'react';
import { Loader2, PackagePlus, RefreshCw, Store, Trash2, Truck, WifiOff } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { useUsageModes } from '@/hooks/useUsageModes';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ALL_CURRENCIES } from '@/types/invoice';
import { toast } from 'sonner';
import { SUPPLIER_INVITE_KEY } from '@/pages/SupplierJoin';
import { DELIVERY_STATUS_LABEL, deliveryProgress, validateDeliveryDraft, type DeliveryStatus } from '@/lib/suppliers';

type SpaceDelivery = {
  id: string; product_name: string; description: string | null; unit: string; quantity: number; unit_cost: number;
  suggested_price: number | null; currency: string; status: DeliveryStatus; received_quantity: number | null;
  review_note: string | null; reviewed_at: string | null; created_at: string; sold: number; sale_price: number | null;
};
type Shop = { supplier_id: string; shop_name: string; supplier_name: string; is_active: boolean; deliveries: SpaceDelivery[] };
type Draft = { productName: string; description: string; sku: string; unit: string; quantity: number; unitCost: number; suggestedPrice: number | ''; currency: string };

const emptyDraft = (currency = 'USD'): Draft => ({ productName: '', description: '', sku: '', unit: 'pièce', quantity: 1, unitCost: 0, suggestedPrice: '', currency });
const fmt = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });

export default function SupplierSpace() {
  const { user, isOnline } = useOfflineAuth();
  const { modes, save: saveModes } = useUsageModes();
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [target, setTarget] = useState<Shop | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const [saving, setSaving] = useState(false);
  const online = isOnline && !user?.isOffline;

  const load = useCallback(async () => {
    if (!user || !online) { setLoading(false); return; }
    setLoading(true);
    try {
      const code = localStorage.getItem(SUPPLIER_INVITE_KEY);
      if (code) {
        const { data: linked, error: claimError } = await (supabase.rpc as any)('claim_supplier_invite', { p_token: code });
        if (!claimError) {
          localStorage.removeItem(SUPPLIER_INVITE_KEY);
          if (!linked) toast.error("Ce lien d'invitation n'est plus valable ou ne correspond pas à l'adresse email de votre compte.");
        }
      }
      const { data, error } = await supabase.rpc('my_supplier_space');
      if (error) throw error;
      setShops((data as unknown as Shop[]) || []);
    } catch (e: any) {
      toast.error(e?.message || 'Chargement impossible');
    } finally {
      setLoading(false);
    }
  }, [user?.id, online]);

  useEffect(() => { void load(); }, [load]);

  // A linked supplier always sees this space in the menu.
  useEffect(() => {
    if (shops.length && modes && modes.length && !modes.includes('supplier')) void saveModes([...modes, 'supplier']);
  }, [shops.length, modes]);

  const openDeposit = (shop: Shop) => {
    setTarget(shop);
    setDraft(emptyDraft(shop.deliveries[0]?.currency || 'USD'));
  };

  const submit = async () => {
    if (!target || !user || saving) return;
    const err = validateDeliveryDraft(draft);
    if (err) { toast.error(err); return; }
    setSaving(true);
    try {
      const { error } = await supabase.from('supplier_deliveries').insert({
        supplier_id: target.supplier_id,
        supplier_user_id: user.id,
        owner_id: user.id, // replaced by the shop owner in the database before saving
        product_name: draft.productName.trim(),
        description: draft.description.trim() || null,
        sku: draft.sku.trim() || null,
        unit: draft.unit.trim() || 'pièce',
        quantity: draft.quantity,
        unit_cost: draft.unitCost,
        suggested_price: draft.suggestedPrice === '' ? null : Number(draft.suggestedPrice),
        currency: draft.currency,
      });
      if (error) throw error;
      toast.success(`Produit envoyé à ${target.shop_name} : en attente de validation`);
      setTarget(null);
      void load();
    } catch (e: any) {
      toast.error(e?.message || 'Envoi impossible');
    } finally {
      setSaving(false);
    }
  };

  const cancel = async (d: SpaceDelivery) => {
    if (!confirm(`Annuler le dépôt « ${d.product_name} » ?`)) return;
    const { error } = await supabase.from('supplier_deliveries').delete().eq('id', d.id).eq('status', 'pending');
    if (error) toast.error(error.message); else { toast.success('Dépôt annulé'); void load(); }
  };

  if (!online) {
    return (
      <Card className="rounded-xl"><CardContent className="py-10 text-center space-y-2 text-muted-foreground">
        <WifiOff className="w-10 h-10 mx-auto opacity-50" />
        <p>Connectez-vous à internet pour voir vos dépôts et vos ventes.</p>
      </CardContent></Card>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-2"><Truck className="w-7 h-7 text-primary" /> Espace fournisseur</h1>
          <p className="text-sm text-muted-foreground mt-1">Déposez vos produits dans les boutiques partenaires et suivez vos ventes.</p>
        </div>
        <Button variant="outline" className="gap-2" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Actualiser
        </Button>
      </div>

      {loading && !shops.length ? (
        <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
      ) : !shops.length ? (
        <Card className="rounded-xl border-dashed"><CardContent className="py-10 text-center space-y-2">
          <Store className="w-10 h-10 mx-auto text-muted-foreground opacity-50" />
          <p className="font-medium">Aucune boutique ne vous a encore invité</p>
          <p className="text-sm text-muted-foreground">Demandez à la boutique de vous ajouter comme fournisseur avec l’adresse <strong>{user?.email}</strong>. Ouvrez ensuite le lien de l’invitation reçue par email pour relier votre compte.</p>
        </CardContent></Card>
      ) : shops.map(shop => {
        const totals = shop.deliveries.reduce((acc, d) => {
          const p = deliveryProgress(d);
          acc.received += p.received; acc.sold += p.sold; acc.remaining += p.remaining;
          if (d.status === 'pending') acc.pending++;
          return acc;
        }, { received: 0, sold: 0, remaining: 0, pending: 0 });
        return (
          <Card key={shop.supplier_id} className="rounded-xl border-0 shadow-md">
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="min-w-0">
                  <CardTitle className="flex items-center gap-2 break-words"><Store className="w-5 h-5 text-primary shrink-0" /> {shop.shop_name}</CardTitle>
                  <p className="text-xs text-muted-foreground mt-1">Vous êtes enregistré comme « {shop.supplier_name} »</p>
                </div>
                {shop.is_active
                  ? <Button className="gap-2" onClick={() => openDeposit(shop)}><PackagePlus className="w-4 h-4" /> Déposer un produit</Button>
                  : <Badge variant="outline">Partenariat en pause</Badge>}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                {[['En attente', totals.pending], ['Reçus', totals.received], ['Vendus', totals.sold], ['Restants', totals.remaining]].map(([l, v]) => (
                  <div key={l as string} className="rounded-xl bg-muted/60 p-3"><p className="text-xs text-muted-foreground">{l}</p><p className="text-xl font-bold">{v}</p></div>
                ))}
              </div>
              {!shop.deliveries.length && <p className="text-sm text-muted-foreground">Aucun produit déposé pour l’instant.</p>}
              <div className="space-y-2">
                {shop.deliveries.map(d => {
                  const p = deliveryProgress(d);
                  return (
                    <div key={d.id} className="rounded-xl border p-3 space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium break-words">{d.product_name}</p>
                          <p className="text-xs text-muted-foreground">Déposé le {new Date(d.created_at).toLocaleDateString('fr-FR')} · {d.quantity} {d.unit} · {fmt(Number(d.unit_cost))} {d.currency}/u</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={d.status === 'rejected' ? 'destructive' : d.status === 'received' ? 'secondary' : 'outline'}>{DELIVERY_STATUS_LABEL[d.status]}</Badge>
                          {d.status === 'pending' && <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" aria-label={`Annuler ${d.product_name}`} onClick={() => void cancel(d)}><Trash2 className="w-4 h-4" /></Button>}
                        </div>
                      </div>
                      {d.status === 'received' && (
                        <>
                          <Progress value={p.percent} aria-label={`${p.percent}% vendus`} />
                          <p className="text-xs text-muted-foreground">
                            {p.sold} vendu{p.sold > 1 ? 's' : ''} sur {p.received} reçu{p.received > 1 ? 's' : ''} · reste {p.remaining}
                            {p.salesAmount != null && <> · ventes : <strong className="text-foreground">{fmt(p.salesAmount)} {d.currency}</strong></>}
                            {d.received_quantity != null && d.received_quantity < d.quantity && <> · {d.quantity - d.received_quantity} non reçu{d.quantity - d.received_quantity > 1 ? 's' : ''}</>}
                          </p>
                        </>
                      )}
                      {d.review_note && <p className="text-xs">Note de la boutique : {d.review_note}</p>}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        );
      })}

      <Dialog open={!!target} onOpenChange={o => { if (!o) setTarget(null); }}>
        <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Déposer un produit</DialogTitle>
            <DialogDescription>{target?.shop_name} validera la réception avant de le mettre en vente.</DialogDescription>
          </DialogHeader>
          <form className="space-y-3" onSubmit={e => { e.preventDefault(); void submit(); }}>
            <div className="space-y-2"><Label htmlFor="sd-name">Nom du produit *</Label><Input id="sd-name" value={draft.productName} onChange={e => setDraft({ ...draft, productName: e.target.value })} placeholder="Ex. Savon Monganga 200 g" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2"><Label htmlFor="sd-qty">Quantité *</Label><Input id="sd-qty" type="number" inputMode="numeric" min={1} value={draft.quantity || ''} onChange={e => setDraft({ ...draft, quantity: Number(e.target.value) })} /></div>
              <div className="space-y-2"><Label htmlFor="sd-unit">Unité</Label><Input id="sd-unit" value={draft.unit} onChange={e => setDraft({ ...draft, unit: e.target.value })} placeholder="pièce, carton…" /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2"><Label htmlFor="sd-cost">Mon prix par unité</Label><Input id="sd-cost" type="number" inputMode="decimal" min={0} step="any" value={draft.unitCost || ''} onChange={e => setDraft({ ...draft, unitCost: Number(e.target.value) })} /></div>
              <div className="space-y-2"><Label>Devise</Label>
                <Select value={draft.currency} onValueChange={currency => setDraft({ ...draft, currency })}>
                  <SelectTrigger aria-label="Devise"><SelectValue /></SelectTrigger>
                  <SelectContent className="max-h-72">{ALL_CURRENCIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2"><Label htmlFor="sd-price">Prix de vente conseillé (facultatif)</Label><Input id="sd-price" type="number" inputMode="decimal" min={0} step="any" value={draft.suggestedPrice} onChange={e => setDraft({ ...draft, suggestedPrice: e.target.value === '' ? '' : Number(e.target.value) })} /></div>
            <div className="space-y-2"><Label htmlFor="sd-sku">Référence (facultatif)</Label><Input id="sd-sku" value={draft.sku} onChange={e => setDraft({ ...draft, sku: e.target.value })} /></div>
            <div className="space-y-2"><Label htmlFor="sd-desc">Description (facultatif)</Label><Textarea id="sd-desc" rows={2} value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} /></div>
            {draft.quantity > 0 && draft.unitCost > 0 && <p className="text-sm rounded-xl bg-muted/60 p-3">Valeur du dépôt : <strong>{fmt(draft.quantity * draft.unitCost)} {draft.currency}</strong></p>}
            <div className="flex gap-2 pt-1">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setTarget(null)}>Annuler</Button>
              <Button type="submit" className="flex-1" disabled={saving}>{saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Envoyer à la boutique'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
