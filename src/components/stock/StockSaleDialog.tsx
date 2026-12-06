import { useEffect, useRef, useState } from 'react';
import { ShoppingCart, Search, Trash2, Loader2, Package } from 'lucide-react';
import type { Product } from '@/hooks/useProducts';
import type { Currency } from '@/types/invoice';
import { tierPrice, type SaleMode, type StockSaleLine } from '@/lib/stockSale';
import { validateSaleQuantities } from '@/lib/productSales';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export type SaleSubmission = { lines: StockSaleLine[]; currency: Currency; clientName: string; paymentMethod: string };
type Props = {
  open: boolean; onOpenChange: (open: boolean) => void; products: Product[];
  initialProductId?: string; defaultCurrency: Currency;
  convert: (amount: number, from: Currency, to: Currency) => number;
  onConfirm: (sale: SaleSubmission) => Promise<boolean>;
};
const fmt = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });

export function StockSaleDialog(p: Props) {
  const [lines, setLines] = useState<StockSaleLine[]>([]);
  const [currency, setCurrency] = useState<Currency>(p.defaultCurrency);
  const [search, setSearch] = useState('');
  const [clientName, setClientName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Espèces');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const initialized = useRef(false);
  const submitting = useRef(false);

  useEffect(() => {
    if (!p.open) { initialized.current = false; return; }
    if (initialized.current) return;
    initialized.current = true;
    const product = p.products.find(x => x.id === p.initialProductId);
    setCurrency((product?.currency || p.defaultCurrency) as Currency);
    setLines(product ? [{ productId: product.id, quantity: 1, unitPrice: product.price, mode: 'retail' }] : []);
    setClientName(''); setPaymentMethod('Espèces'); setSearch(''); setError(null);
  }, [p.open, p.initialProductId, p.products, p.defaultCurrency]);

  const candidates = p.products.filter(x => x.isActive && x.quantityInStock > 0
    && (!search || `${x.name} ${x.sku || ''}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()))
    && !lines.some(l => l.productId === x.id)).slice(0, 6);
  const stockError = validateSaleQuantities(lines, p.products);
  const priceError = lines.some(l => !Number.isFinite(l.unitPrice) || l.unitPrice < 0) ? 'Le prix ne peut pas être négatif.' : null;
  const roundPrice = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
  const total = Math.round(lines.reduce((sum, l) => sum + Math.round(l.quantity * roundPrice(l.unitPrice) * 100) / 100, 0) * 100) / 100;
  const setMode = (productId: string, mode: SaleMode) => {
    const product = p.products.find(x => x.id === productId);
    if (!product) return;
    update(productId, { mode, unitPrice: Math.round(p.convert(tierPrice(product, mode), product.currency as Currency, currency) * 100) / 100 });
  };
  const update = (productId: string, data: Partial<StockSaleLine>) => setLines(old => old.map(l => l.productId === productId ? { ...l, ...data } : l));
  const confirm = async () => {
    if (submitting.current || !lines.length || stockError || priceError) return;
    submitting.current = true; setBusy(true); setError(null);
    try {
      const ok = await p.onConfirm({ lines, currency, clientName: clientName.trim() || 'Client comptoir', paymentMethod });
      if (!ok) setError('La vente n’a pas été enregistrée. Réessayez.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Impossible d’enregistrer la vente.'); }
    finally { submitting.current = false; setBusy(false); }
  };

  return <Dialog open={p.open} onOpenChange={open => { if (!busy) p.onOpenChange(open); }}>
    <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto" onInteractOutside={e => { if (busy) e.preventDefault(); }}>
      <DialogHeader><DialogTitle className="flex gap-2 items-center"><ShoppingCart className="h-5 w-5 text-primary" />Vendre des produits</DialogTitle><DialogDescription>Vente au comptoir</DialogDescription></DialogHeader>
      <fieldset disabled={busy} className="space-y-4 min-w-0">
        <div className="space-y-2"><Label htmlFor="sale-search">Produit</Label><div className="relative"><Search className="h-4 w-4 absolute left-3 top-3 text-muted-foreground" /><Input id="sale-search" className="pl-9" placeholder="Nom ou référence du produit" value={search} onChange={e => setSearch(e.target.value)} /></div></div>
        <div className="space-y-2">
          {candidates.map(product => <Button key={product.id} type="button" variant="outline" className="w-full h-auto justify-start gap-3 p-3 text-left whitespace-normal" onClick={() => {
            const targetCurrency = lines.length ? currency : product.currency as Currency;
            setCurrency(targetCurrency);
            setLines(old => [...old, { productId: product.id, quantity: 1, unitPrice: Math.round(p.convert(product.price, product.currency as Currency, targetCurrency) * 100) / 100, mode: 'retail' }]);
            setSearch('');
          }}>
            {product.imageUrl ? <img src={product.imageUrl} alt="" className="h-10 w-10 shrink-0 rounded-md object-contain bg-muted" /> : <Package className="h-8 w-8 shrink-0 text-muted-foreground" />}
            <span className="min-w-0"><span className="block font-medium break-words">{product.name}</span><span className="block text-xs text-muted-foreground">Détail {fmt(product.price)}{product.wholesalePrice != null ? ` · Gros ${fmt(product.wholesalePrice)}` : ''} {product.currency} · Stock : {product.quantityInStock}</span></span>
          </Button>)}
          {!candidates.length && <p className="text-sm text-muted-foreground">{lines.length ? 'Aucun autre produit disponible.' : 'Aucun produit disponible en stock.'}</p>}
        </div>
        {lines.length > 0 && <div className="space-y-3 border-t pt-3">
          <h3 className="font-medium">Panier · {currency}</h3>
          {lines.map(line => {
            const product = p.products.find(x => x.id === line.productId);
            return <div key={line.productId} className="border-b pb-3 space-y-2">
              <div className="flex items-center justify-between gap-2"><strong className="text-sm break-words">{product?.name || 'Produit indisponible'}</strong><Button type="button" variant="ghost" size="icon" className="shrink-0 text-destructive" aria-label={`Retirer ${product?.name}`} onClick={() => setLines(old => old.filter(l => l.productId !== line.productId))}><Trash2 className="h-4 w-4" /></Button></div>
              <div role="radiogroup" aria-label={`Type de vente ${product?.name || ''}`} className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
                {(['retail', 'wholesale'] as SaleMode[]).map(mode => <button key={mode} type="button" role="radio" aria-checked={(line.mode || 'retail') === mode} onClick={() => setMode(line.productId, mode)} className={`rounded-lg px-2 py-1.5 text-sm font-medium transition ${(line.mode || 'retail') === mode ? 'bg-background shadow text-foreground' : 'text-muted-foreground'}`}>{mode === 'retail' ? 'Détail' : 'Gros'}</button>)}
              </div>
              {line.mode === 'wholesale' && product?.wholesalePrice == null && <p className="text-xs text-muted-foreground">Aucun prix en gros enregistré : saisissez le prix convenu.</p>}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1"><Label htmlFor={`sale-qty-${line.productId}`}>Quantité</Label><Input id={`sale-qty-${line.productId}`} type="number" min={1} max={product?.quantityInStock} step={1} inputMode="numeric" value={line.quantity || ''} onChange={e => update(line.productId, { quantity: Number(e.target.value) })} /></div>
                <div className="space-y-1"><Label htmlFor={`sale-price-${line.productId}`}>Prix unitaire ({currency})</Label><Input id={`sale-price-${line.productId}`} type="number" min={0} step="0.01" inputMode="decimal" value={line.unitPrice} onChange={e => update(line.productId, { unitPrice: Number(e.target.value) })} /></div>
              </div>
              <div className="flex justify-between gap-2 text-xs text-muted-foreground"><span>Stock restant : {(product?.quantityInStock || 0) - line.quantity}</span><strong className="break-all text-right text-foreground">{fmt(Math.round(line.quantity * roundPrice(line.unitPrice) * 100) / 100)} {currency}</strong></div>
            </div>;
          })}
        </div>}
        <div className="space-y-2"><Label htmlFor="sale-client">Client (facultatif)</Label><Input id="sale-client" value={clientName} onChange={e => setClientName(e.target.value)} placeholder="Client comptoir" /></div>
        <div className="space-y-2"><Label htmlFor="sale-payment">Paiement reçu</Label><Select value={paymentMethod} onValueChange={setPaymentMethod} disabled={busy}><SelectTrigger id="sale-payment"><SelectValue /></SelectTrigger><SelectContent>{['Espèces', 'Mobile Money', 'Virement', 'Carte bancaire'].map(method => <SelectItem key={method} value={method}>{method}</SelectItem>)}</SelectContent></Select></div>
        <div className="flex justify-between gap-3 rounded-xl bg-muted p-3"><span>Total encaissé</span><strong className="text-lg text-right break-all">{fmt(total)} {currency}</strong></div>
        {(stockError || priceError || error) && <p role="alert" className="text-sm text-destructive">{stockError || priceError || error}</p>}
        <Button type="button" className="w-full gap-2" disabled={busy || !lines.length || !!stockError || !!priceError} onClick={confirm}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingCart className="h-4 w-4" />}{busy ? 'Enregistrement…' : 'Valider la vente'}</Button>
      </fieldset>
    </DialogContent>
  </Dialog>;
}