import { useMemo, useRef, useState } from 'react';
import { Loader2, ScanLine, ShoppingCart, PackagePlus, Check } from 'lucide-react';
import { LiveProductScanner } from './LiveProductScanner';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import type { Product } from '@/hooks/useProducts';
import { readProductImage } from '@/lib/productImage';
import { useNavigate } from 'react-router-dom';
import { rankProducts, scanTotals, normalizeText, type ScanMode, type ScanResult } from '@/lib/productMatch';

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  products: Product[];
  defaultCurrency: string;
  createProduct: (d: Omit<Product, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<Product | null>;
  updateProduct: (id: string, d: Partial<Product>) => Promise<boolean>;
  logMovement: (d: { productId: string; movementType: 'entry' | 'exit' | 'adjustment'; quantity: number; previousStock: number; newStock: number; referenceType?: string; reason?: string }) => Promise<void>;
  createExpense: (d: any) => Promise<string | null>;
  onDone: () => void;
};

const NEW = '__new__';

export function ScanProductDialog(p: Props) {
  const navigate = useNavigate();
  const [productPhoto, setProductPhoto] = useState<string | null>(null);
  const session = useRef(0);
  const [preview, setPreview] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<ScanMode>('sale');
  const [qty, setQty] = useState(1);
  const [unitPrice, setUnitPrice] = useState(0);
  const [newSalePrice, setNewSalePrice] = useState(0);
  const [recordExpense, setRecordExpense] = useState(true);
  const [saving, setSaving] = useState(false);

  const reset = () => {
    session.current += 1;
    setScanning(false);
    setProductPhoto(null); setPreview(null); setScan(null); setSearch(''); setSelectedId(null); setMode('sale');
    setQty(1); setUnitPrice(0); setNewSalePrice(0); setRecordExpense(true);
  };

  const candidates = useMemo(() => {
    const q: ScanResult | null = search.trim() ? { product_name: search } : scan;
    if (!q) return [];
    const ranked = rankProducts(q, p.products.filter(x => x.isActive), 5).map(r => r.product);
    if (search.trim()) {
      const n = normalizeText(search);
      for (const x of p.products) if (x.isActive && normalizeText(x.name).includes(n) && !ranked.includes(x)) ranked.push(x);
    }
    return ranked.slice(0, 6);
  }, [scan, search, p.products]);

  const selected = selectedId && selectedId !== NEW ? p.products.find(x => x.id === selectedId) || null : null;
  const isNew = selectedId === NEW;
  const newName = (search.trim() || [scan?.brand, scan?.product_name, scan?.variant].filter(Boolean).join(' ')).trim();

  const choose = (id: string, m = mode) => {
    session.current += 1;
    setScanning(false);
    setSelectedId(id);
    const prod = p.products.find(x => x.id === id);
    if (prod) setUnitPrice(m === 'sale' ? prod.price : (prod.costPrice ?? 0));
  };
  const switchMode = (m: ScanMode) => {
    setMode(m);
    if (m === 'sale' && isNew) setSelectedId(null);
    if (selected) setUnitPrice(m === 'sale' ? selected.price : (selected.costPrice ?? 0));
  };

  const readLabel = async (dataUrl: string): Promise<boolean> => {
    const currentSession = session.current;
    if (!navigator.onLine) throw new Error('Le scan nécessite une connexion. Recherchez le produit par son nom hors ligne.');
    setScanning(true);
    try {
      const { data, error } = await supabase.functions.invoke('scan-product-label', { body: { image: dataUrl } });
      if (currentSession !== session.current) return false;
      if (error) {
        const details = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
        throw new Error(details?.error || 'Lecture impossible');
      }
      if (!data?.readable) return false;
      const result: ScanResult = { product_name: data.product_name, brand: data.brand, variant: data.variant, keywords: data.keywords };
      setScan(result);
      const best = rankProducts(result, p.products.filter(x => x.isActive), 1)[0];
      if (best && best.score >= 0.6) {
        setPreview(dataUrl); setProductPhoto(dataUrl); choose(best.product.id);
        return true;
      }
      return false;
    } finally {
      if (currentSession === session.current) setScanning(false);
    }
  };

  const totals = scanTotals({
    mode, quantity: qty, unitPrice, currentStock: selected?.quantityInStock ?? 0, costPrice: selected?.costPrice ?? null,
  });
  const currency = selected?.currency || p.defaultCurrency;
  const fmt = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
  const canConfirm = !saving && totals.quantity > 0 && (selected || (isNew && mode === 'purchase' && newName && productPhoto)) && !totals.insufficient;

  const confirm = async () => {
    if (!canConfirm) return;
    if (mode === 'sale' && selected) {
      p.onOpenChange(false);
      navigate('/create', { state: { stockSale: true, productId: selected.id, quantity: totals.quantity, unitPrice } });
      reset(); return;
    }
    setSaving(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      if (isNew) {
        const created = await p.createProduct({
          imageUrl: productPhoto, name: newName, description: '', sku: '', price: newSalePrice, currency, quantityInStock: totals.quantity,
          minStockAlert: 5, category: '', unit: 'pièce', isActive: true, costPrice: unitPrice || null, supplier: null,
        });
        if (!created) return;
        await p.logMovement({ productId: created.id, movementType: 'entry', quantity: totals.quantity, previousStock: 0, newStock: totals.quantity, referenceType: 'scan_purchase', reason: 'Achat (scan)' });
        if (recordExpense && totals.total > 0) {
          await p.createExpense({ expenseType: 'stock', category: 'Achat', description: `Approvisionnement — ${newName} (${totals.quantity} pièce)`, amount: totals.total, currency, expenseDate: today });
        }
      } else if (selected) {
        const prev = selected.quantityInStock;
        const extras = mode === 'purchase' && unitPrice > 0 ? { costPrice: unitPrice } : {};
        const ok = await p.updateProduct(selected.id, { quantityInStock: totals.newStock, ...extras });
        if (!ok) return;
        await p.logMovement({
          productId: selected.id, movementType: mode === 'sale' ? 'exit' : 'entry', quantity: totals.quantity,
          previousStock: prev, newStock: totals.newStock, referenceType: mode === 'sale' ? 'scan_sale' : 'scan_purchase',
          reason: mode === 'sale'
            ? `Vente (scan) — ${totals.quantity} × ${fmt(unitPrice)} = ${fmt(totals.total)} ${currency}`
            : `Achat (scan) — ${totals.quantity} × ${fmt(unitPrice)} = ${fmt(totals.total)} ${currency}`,
        });
        if (mode === 'purchase' && recordExpense && totals.total > 0) {
          await p.createExpense({ expenseType: 'stock', category: 'Achat', description: `Approvisionnement — ${selected.name} (${totals.quantity} ${selected.unit})`, amount: totals.total, currency, expenseDate: today, supplier: selected.supplier || '' });
        }
      }
      toast.success(mode === 'sale' ? `Vente enregistrée : ${fmt(totals.total)} ${currency}` : `Achat enregistré : ${fmt(totals.total)} ${currency}`);
      p.onDone();
      reset();
      p.onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={p.open} onOpenChange={(v) => { if (!v) reset(); p.onOpenChange(v); }}>
      <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><ScanLine className="w-5 h-5 text-primary" /> Scanner un produit</DialogTitle>
          <DialogDescription>Identification du produit par son nom ou son étiquette.</DialogDescription>
        </DialogHeader>

        <LiveProductScanner active={p.open && !selectedId} onFrame={readLabel} />

        {preview && (
          <div className="relative rounded-xl overflow-hidden border bg-muted">
            <img src={preview} alt="Étiquette scannée" className="w-full max-h-48 object-contain" />
            {scanning && (
              <div className="absolute inset-0 flex items-center justify-center bg-background/70 gap-2 text-sm font-medium">
                <Loader2 className="w-4 h-4 animate-spin" /> Lecture de l’étiquette…
              </div>
            )}
          </div>
        )}

        {scan && (
          <p className="text-sm">Lu sur l’étiquette : <strong>{[scan.brand, scan.product_name, scan.variant].filter(Boolean).join(' · ')}</strong></p>
        )}

        <div className="space-y-2">
          <Label htmlFor="scan-search">{scan ? 'Pas le bon produit ? Cherchez-le' : 'Ou cherchez le produit'}</Label>
          <Input id="scan-search" value={search} onChange={e => { session.current += 1; setSearch(e.target.value); setSelectedId(null); }} placeholder="Nom ou référence du produit" />
        </div>

        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Type d’opération">
          <Button type="button" variant={mode === 'sale' ? 'default' : 'outline'} onClick={() => switchMode('sale')} className="gap-2" aria-pressed={mode === 'sale'}>
            <ShoppingCart className="w-4 h-4" /> Vente
          </Button>
          <Button type="button" variant={mode === 'purchase' ? 'default' : 'outline'} onClick={() => switchMode('purchase')} className="gap-2" aria-pressed={mode === 'purchase'}>
            <PackagePlus className="w-4 h-4" /> Achat
          </Button>
        </div>

        {(scan || search.trim()) && (
          <div className="space-y-2">
            {candidates.map(c => (
              <button key={c.id} type="button" onClick={() => choose(c.id)}
                className={`w-full text-left rounded-xl border p-3 flex items-center justify-between gap-2 transition-colors ${selectedId === c.id ? 'border-primary bg-primary/5' : 'hover:bg-muted'}`}>
                <span className="min-w-0">
                  <span className="font-medium block break-words">{c.name}</span>
                  <span className="text-xs text-muted-foreground">{c.price.toLocaleString('fr-FR')} {c.currency} · stock {c.quantityInStock} {c.unit}</span>
                </span>
                {selectedId === c.id && <Check className="w-4 h-4 text-primary shrink-0" />}
              </button>
            ))}
            {!candidates.length && <p className="text-sm text-muted-foreground">Aucun produit correspondant dans votre stock.</p>}
            {mode === 'purchase' && newName && (
              <button type="button" onClick={() => { setSelectedId(NEW); setUnitPrice(0); }}
                className={`w-full text-left rounded-xl border border-dashed p-3 text-sm ${isNew ? 'border-primary bg-primary/5' : 'hover:bg-muted'}`}>
                + Nouveau produit « {newName} »
              </button>
            )}
            {mode === 'sale' && !candidates.length && <p className="text-xs text-muted-foreground">Pour vendre, le produit doit d’abord être dans votre stock (passez en « Achat » pour l’ajouter).</p>}
          </div>
        )}

        {(selected || isNew) && (
          <div className="space-y-3 rounded-xl border p-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="scan-qty">Quantité</Label>
                <Input id="scan-qty" type="number" inputMode="numeric" min={1} value={qty || ''} onChange={e => setQty(Number(e.target.value))} />
              </div>
              <div>
                <Label htmlFor="scan-price">{mode === 'sale' ? 'Prix de vente unitaire' : 'Prix d’achat unitaire'}</Label>
                <Input id="scan-price" type="number" inputMode="decimal" min={0} step="0.01" value={unitPrice || ''} onChange={e => setUnitPrice(Number(e.target.value))} />
              </div>
            </div>
            {isNew && (
              <div className="space-y-2">
                <Label htmlFor="scan-product-photo">Photo du produit * · 1 Mo max</Label>
                <Input id="scan-product-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={async e => { const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; try { setProductPhoto(await readProductImage(file)); } catch (err) { toast.error(err instanceof Error ? err.message : 'Image illisible'); } }} />
                {productPhoto && <img src={productPhoto} alt="Photo du nouveau produit" className="w-full h-24 object-contain" />}
                <Label htmlFor="scan-sale">Prix de vente prévu</Label>
                <Input id="scan-sale" type="number" inputMode="decimal" min={0} step="0.01" value={newSalePrice || ''} onChange={e => setNewSalePrice(Number(e.target.value))} />
              </div>
            )}
            <div className="rounded-xl bg-muted/60 p-3 space-y-1 text-sm">
              <div className="flex justify-between gap-2"><span>{mode === 'sale' ? 'Total à encaisser' : 'Coût total de l’achat'}</span><strong className="text-base break-all text-right">{fmt(totals.total)} {currency}</strong></div>
              <div className="flex justify-between gap-2"><span>Stock</span><span>{selected?.quantityInStock ?? 0} → <strong className={totals.insufficient ? 'text-destructive' : ''}>{totals.newStock}</strong></span></div>
              {totals.margin !== null && <div className="flex justify-between gap-2"><span>Bénéfice sur cette vente</span><span className={totals.margin >= 0 ? 'text-green-600 font-medium' : 'text-destructive font-medium'}>{fmt(totals.margin)} {currency}</span></div>}
              {totals.insufficient && <Badge variant="destructive">Stock insuffisant : il reste {selected?.quantityInStock}</Badge>}
            </div>
            {mode === 'purchase' && (
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="scan-expense" className="text-sm">Enregistrer l’achat dans mes dépenses</Label>
                <Switch id="scan-expense" checked={recordExpense} onCheckedChange={setRecordExpense} />
              </div>
            )}
            <Button className="w-full" onClick={confirm} disabled={!canConfirm}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : mode === 'sale' ? 'Créer la facture de vente' : 'Valider l’achat'}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
