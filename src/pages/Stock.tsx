import { ALL_CURRENCIES, CURRENCY_CONFIG, type Currency, type Invoice } from '@/types/invoice';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useOfflineInvoices } from '@/hooks/useOfflineInvoices';
import { useOfflineTemplates } from '@/hooks/useOfflineTemplates';
import { useAdminTemplates } from '@/hooks/useAdminTemplates';
import { useOfflineProfile } from '@/hooks/useOfflineProfile';
import { StockSaleDialog, type SaleSubmission } from '@/components/stock/StockSaleDialog';
import { SaleReceiptDialog } from '@/components/stock/SaleReceiptDialog';
import { buildStockSale, nextStockSaleNumber } from '@/lib/stockSale';
import { SalesPanel } from '@/components/stock/SalesPanel';
import { readProductImage } from '@/lib/productImage';
import {
  ShoppingCart, Store, ImagePlus,
  Package, Plus, Trash2, Edit, AlertTriangle, Search,
  ArrowUp, ArrowDown, BarChart3, Clock, Download, ClipboardCheck, TrendingUp, Truck, ScanLine,
} from 'lucide-react';
import { ScanProductDialog } from '@/components/stock/ScanProductDialog';
import SuppliersPanel from '@/components/stock/SuppliersPanel';
import { useProducts, Product } from '@/hooks/useProducts';
import { useStockMovements } from '@/hooks/useStockMovements';
import { useExpenses } from '@/hooks/useExpenses';
import { useGlobalCurrency } from '@/hooks/useGlobalCurrency';
import { useCurrencyConverter } from '@/hooks/useCurrencyConverter';
import { stockStatus, marginPercent, inventoryMovement, suggestedReorder, productsToCsv } from '@/lib/stockRules';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';

type StatusFilter = 'all' | 'out' | 'low' | 'ok';

export default function Stock() {
  const { invoices, addInvoice } = useOfflineInvoices();
  const { templates, getDefaultTemplate, incrementInvoiceNumber } = useOfflineTemplates();
  const { adminTemplates } = useAdminTemplates();
  // Receipt uses the user's POS template first, then a ready-made one.
  const ownTemplates = templates.filter(t => !t.isAdminTemplate);
  const isPos = (t: { documentType: string; paperFormat: string }) => t.documentType === 'recu' || String(t.paperFormat).startsWith('THERMAL');
  const posTemplate = ownTemplates.find(t => isPos(t) && t.isDefault) || ownTemplates.find(isPos) || (() => {
    const ready = adminTemplates.find(isPos);
    if (!ready) return null;
    const id = ownTemplates.find(t => t.logoUrl || t.signatureUrl || t.stampUrl);
    return { ...ready, logoUrl: id?.logoUrl || '', signatureUrl: id?.signatureUrl || '', stampUrl: id?.stampUrl || '', footerPhone: id?.footerPhone || '', footerEmail: id?.footerEmail || '', footerWebsite: id?.footerWebsite || '' };
  })();
  const { profile } = useOfflineProfile();
  const [showSale, setShowSale] = useState(false);
  const [saleProductId, setSaleProductId] = useState<string>();
  const [saleReceipt, setSaleReceipt] = useState<Invoice | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isListed, setIsListed] = useState(false);
  const [orderPhone, setOrderPhone] = useState('');
  const [photoLoading, setPhotoLoading] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const { products, loading, createProduct, updateProduct, deleteProduct, adjustStock, refetch: refetchProducts } = useProducts();
  const { movements, loading: movementsLoading, logMovement, refetch: refetchMovements } = useStockMovements();
  const { createExpense } = useExpenses();
  const { primaryCurrency } = useGlobalCurrency();
  const { convert } = useCurrencyConverter();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showDialog, setShowDialog] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showAdjustDialog, setShowAdjustDialog] = useState(false);
  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [adjustQty, setAdjustQty] = useState(0);
  const [adjustType, setAdjustType] = useState<'add' | 'remove'>('add');
  const [adjustReason, setAdjustReason] = useState('');
  const [recordExpense, setRecordExpense] = useState(true);
  const [unitCost, setUnitCost] = useState(0);
  const [adjustSupplier, setAdjustSupplier] = useState('');
  const [busy, setBusy] = useState(false);
  const [showInventory, setShowInventory] = useState(false);
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [showScan, setShowScan] = useState(false);
  const [pendingDeliveries, setPendingDeliveries] = useState(0);

  // Form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [sku, setSku] = useState('');
  const [price, setPrice] = useState(0);
  const [costPrice, setCostPrice] = useState<number | ''>('');
  const [wholesalePrice, setWholesalePrice] = useState<number | ''>('');
  const [supplier, setSupplier] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [quantityInStock, setQuantityInStock] = useState(0);
  const [minStockAlert, setMinStockAlert] = useState(5);
  const [category, setCategory] = useState('');
  const [unit, setUnit] = useState('pièce');

  const categories = useMemo(
    () => Array.from(new Set(products.map(p => p.category).filter(Boolean) as string[])).sort((a, b) => a.localeCompare(b)),
    [products]
  );

  const filteredProducts = products.filter(p => {
    const q = searchQuery.toLowerCase();
    const matchesText = !q || p.name.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q)
      || p.category?.toLowerCase().includes(q) || p.supplier?.toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'all' || stockStatus(p) === statusFilter;
    const matchesCategory = categoryFilter === 'all' || p.category === categoryFilter;
    return matchesText && matchesStatus && matchesCategory;
  });

  const toPrimary = (amount: number, from: string) => convert(amount, from as any, primaryCurrency as any);
  const alertProducts = products.filter(p => stockStatus(p) !== 'ok');
  const outCount = products.filter(p => stockStatus(p) === 'out').length;
  const totalValue = products.reduce((sum, p) => sum + toPrimary(p.price * p.quantityInStock, p.currency), 0);
  const costValue = products.reduce((sum, p) => sum + (p.costPrice != null ? toPrimary(p.costPrice * p.quantityInStock, p.currency) : 0), 0);
  const hasCost = products.some(p => p.costPrice != null);
  const fmt = (n: number) => Math.round(n).toLocaleString('fr-FR');

  const resetForm = () => {
    setImageUrl(null); setIsListed(false); setOrderPhone('');
    setName(''); setDescription(''); setSku(''); setPrice(0); setCostPrice(''); setWholesalePrice(''); setSupplier('');
    setCurrency(primaryCurrency || 'USD'); setQuantityInStock(0); setMinStockAlert(5);
    setCategory(''); setUnit('pièce'); setEditingProduct(null);
  };

  const openEditor = (product?: Product) => {
    if (product) {
      setEditingProduct(product);
      setImageUrl(product.imageUrl || null); setIsListed(product.isListed || false); setOrderPhone(product.orderPhone || '');
      setName(product.name);
      setDescription(product.description || '');
      setSku(product.sku || '');
      setPrice(product.price);
      setCostPrice(product.costPrice ?? '');
      setWholesalePrice(product.wholesalePrice ?? '');
      setSupplier(product.supplier || '');
      setCurrency(product.currency);
      setQuantityInStock(product.quantityInStock);
      setMinStockAlert(product.minStockAlert);
      setCategory(product.category || '');
      setUnit(product.unit);
    } else {
      resetForm();
    }
    setShowDialog(true);
  };

  const handleSave = async () => {
    if (savingProduct || photoLoading) return;
    if (!name.trim()) { toast.error('Entrez le nom du produit'); return; }
    if (!editingProduct && !imageUrl) { toast.error('Ajoutez une photo du produit.'); return; }
    if (isListed && (!imageUrl || !/^\+?\d{8,15}$/.test(orderPhone))) { toast.error('Pour publier, ajoutez une photo et un numéro WhatsApp avec indicatif pays.'); return; }
    if (price < 0 || (costPrice !== '' && costPrice < 0) || (wholesalePrice !== '' && wholesalePrice < 0)) { toast.error('Les prix ne peuvent pas être négatifs'); return; }

    const data = {
      imageUrl, isListed, orderPhone: orderPhone || null,
      name: name.trim(), description, sku, price, currency, quantityInStock,
      minStockAlert, category: category.trim(), unit, isActive: true,
      costPrice: costPrice === '' ? null : Number(costPrice), wholesalePrice: wholesalePrice === '' ? null : Number(wholesalePrice), supplier: supplier.trim() || null,
    };

    setSavingProduct(true);
    try {
      const result = editingProduct ? await updateProduct(editingProduct.id, data) : await createProduct(data);
      if (result) { setShowDialog(false); resetForm(); }
    } finally { setSavingProduct(false); }
  };

  const openAdjust = (product: Product, type: 'add' | 'remove', qty = 0) => {
    setAdjustTarget(product); setAdjustType(type); setAdjustQty(qty); setAdjustReason('');
    setUnitCost(product.costPrice ?? 0); setAdjustSupplier(product.supplier || ''); setRecordExpense(true);
    setShowAdjustDialog(true);
  };

  const handleAdjust = async () => {
    if (!adjustTarget || adjustQty <= 0 || busy) return;
    if (adjustType === 'remove' && adjustQty > adjustTarget.quantityInStock) {
      toast.error(`Stock insuffisant : il reste ${adjustTarget.quantityInStock} ${adjustTarget.unit}`);
      return;
    }
    setBusy(true);
    try {
      const change = adjustType === 'add' ? adjustQty : -adjustQty;
      const prevStock = adjustTarget.quantityInStock;
      const newStock = Math.max(0, prevStock + change);
      const willRecordExpense = adjustType === 'add' && recordExpense && unitCost > 0;
      // One update so the new quantity and the purchase info are saved together (no stale overwrite).
      const extras = willRecordExpense
        ? { costPrice: unitCost, supplier: adjustSupplier.trim() || adjustTarget.supplier || null }
        : {};
      const success = await updateProduct(adjustTarget.id, { quantityInStock: newStock, ...extras });
      if (!success) return;
      await logMovement({
        productId: adjustTarget.id,
        movementType: adjustType === 'add' ? 'entry' : 'exit',
        quantity: adjustQty,
        previousStock: prevStock,
        newStock,
        referenceType: 'manual',
        reason: adjustReason || (adjustType === 'add' ? 'Entrée manuelle' : 'Sortie manuelle'),
      });
      if (willRecordExpense) {
        await createExpense({
          expenseType: 'stock', category: 'Achat',
          description: `Approvisionnement — ${adjustTarget.name} (${adjustQty} ${adjustTarget.unit})`,
          amount: Math.round(unitCost * adjustQty * 100) / 100, currency: adjustTarget.currency,
          expenseDate: new Date().toISOString().slice(0, 10), supplier: adjustSupplier.trim(),
          notes: adjustReason || undefined,
        });
      }
      refetchMovements();
      setShowAdjustDialog(false);
    } finally {
      setBusy(false);
    }
  };

  const openInventory = () => {
    setCounts(Object.fromEntries(products.map(p => [p.id, String(p.quantityInStock)])));
    setShowInventory(true);
  };

  const inventoryChanges = products
    .map(p => ({ p, counted: counts[p.id] }))
    .filter(({ p, counted }) => counted !== undefined && counted !== '' && Number(counted) >= 0 && Number(counted) !== p.quantityInStock);

  const applyInventory = async () => {
    if (busy) return;
    setBusy(true);
    let done = 0;
    try {
      for (const { p, counted } of inventoryChanges) {
        const mv = inventoryMovement(p.quantityInStock, Math.round(Number(counted)));
        const ok = await adjustStock(p.id, mv.change);
        if (!ok) continue;
        await logMovement({
          productId: p.id, movementType: mv.movementType, quantity: mv.quantity,
          previousStock: p.quantityInStock, newStock: p.quantityInStock + mv.change,
          referenceType: 'inventory', reason: 'Inventaire physique',
        });
        done++;
      }
      refetchMovements();
      toast.success(done ? `Inventaire enregistré : ${done} produit${done > 1 ? 's' : ''} corrigé${done > 1 ? 's' : ''}` : 'Aucun écart à corriger');
      setShowInventory(false);
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    if (!products.length) { toast.error('Aucun produit à exporter'); return; }
    const blob = new Blob(['\uFEFF' + productsToCsv(filteredProducts.length ? filteredProducts : products)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stock-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openSale = (productId?: string) => {
    setSaleProductId(productId);
    setShowSale(true);
  };

  const confirmSale = async (sale: SaleSubmission) => {
    const { items, total } = buildStockSale(sale.lines, products, sale.currency, convert);
    const template = getDefaultTemplate('facture');
    const invoiceNumber = nextStockSaleNumber(invoices, template ? template.customNumberPrefix || '' : 'FAC-', template?.nextInvoiceNumber);
    const result = await addInvoice({
      documentType: 'facture', templateId: template?.id, invoiceNumber,
      clientName: sale.clientName, paymentStatus: 'paid', currency: sale.currency,
      date: new Date().toLocaleDateString('en-CA'), paymentMethod: sale.paymentMethod,
      note: '', advanceAmount: 0, items, total,
    });
    if (!result) return false;
    // Reuse invoice-linked stock exits; the receipt is a view, not a second sale.
    try {
      for (const line of sale.lines) {
        const product = products.find(p => p.id === line.productId);
        if (!product) continue;
        const ok = await adjustStock(product.id, -line.quantity);
        if (!ok) { toast.error(`Vente enregistrée, sortie de stock à vérifier : ${product.name}.`); continue; }
        await logMovement({ productId: product.id, movementType: 'exit', quantity: line.quantity,
          previousStock: product.quantityInStock, newStock: product.quantityInStock - line.quantity,
          referenceType: 'invoice', referenceId: result.id, reason: `Vente - facture ${invoiceNumber}` });
      }
      if (template) await incrementInvoiceNumber(template.id);
      refetchMovements();
    } catch {
      toast.error('Vente enregistrée, mouvements de stock à vérifier.');
    }
    setShowSale(false);
    setSaleReceipt(result);
    return true;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const potentialMargin = totalValue - costValue;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">Gestion des stocks</h1>
          <p className="text-muted-foreground mt-1 text-sm">Produits, prix d'achat, marges, inventaire et approvisionnements</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => openSale()} className="gap-2"><ShoppingCart className="w-4 h-4" />Vendre</Button>
          <Link to="/boutique"><Button variant="outline" className="gap-2"><Store className="w-4 h-4" />Boutique publique</Button></Link>
          <Button onClick={() => setShowScan(true)} className="gap-2">
            <ScanLine className="w-4 h-4" /> Scanner
          </Button>
          <Button variant="outline" onClick={openInventory} className="gap-2" disabled={!products.length}>
            <ClipboardCheck className="w-4 h-4" /> Inventaire
          </Button>
          <Button variant="outline" onClick={exportCsv} className="gap-2">
            <Download className="w-4 h-4" /> Exporter
          </Button>
          <Button onClick={() => openEditor()} className="gap-2 bg-gradient-to-r from-primary to-secondary text-primary-foreground">
            <Plus className="w-4 h-4" /> Nouveau produit
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-0 shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <Package className="w-4 h-4 text-primary" />
              <p className="text-xs text-muted-foreground">Produits</p>
            </div>
            <p className="text-2xl font-bold">{products.length}</p>
            <p className="text-xs text-muted-foreground">{products.reduce((s, p) => s + p.quantityInStock, 0).toLocaleString('fr-FR')} articles</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-secondary/10 to-secondary/5 border-0 shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <BarChart3 className="w-4 h-4 text-secondary" />
              <p className="text-xs text-muted-foreground">Valeur de vente</p>
            </div>
            <p className="text-base sm:text-lg md:text-2xl font-bold break-all leading-tight">
              {fmt(totalValue)} <span className="text-xs sm:text-sm text-muted-foreground">{primaryCurrency}</span>
            </p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-green-500/10 to-green-500/5 border-0 shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="w-4 h-4 text-green-600" />
              <p className="text-xs text-muted-foreground">Marge potentielle</p>
            </div>
            {hasCost ? (
              <p className="text-base sm:text-lg md:text-2xl font-bold break-all leading-tight text-green-600">
                {fmt(potentialMargin)} <span className="text-xs sm:text-sm text-muted-foreground">{primaryCurrency}</span>
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">Ajoutez les prix d'achat pour la calculer</p>
            )}
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-amber-500/10 to-amber-500/5 border-0 shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <p className="text-xs text-muted-foreground">À réapprovisionner</p>
            </div>
            <p className="text-2xl font-bold">{alertProducts.length}</p>
            <p className="text-xs text-muted-foreground">dont {outCount} en rupture</p>
          </CardContent>
        </Card>
      </div>

      {/* Low stock alert with reorder suggestions */}
      {alertProducts.length > 0 && (
        <Card className="border-amber-500/30 bg-amber-50/50 dark:bg-amber-950/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="w-5 h-5 text-amber-600" />
              <span className="font-semibold text-amber-700 dark:text-amber-400">Produits à réapprovisionner</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {alertProducts.map(p => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => openAdjust(p, 'add', suggestedReorder(p))}
                  className="text-left"
                  title="Enregistrer un approvisionnement"
                >
                  <Badge variant="outline" className={stockStatus(p) === 'out' ? 'border-destructive text-destructive' : 'border-amber-500 text-amber-700 dark:text-amber-400'}>
                    {p.name} : {p.quantityInStock} {p.unit} · commander {suggestedReorder(p)}
                  </Badge>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="products" className="space-y-4">
        <TabsList className="flex flex-wrap h-auto justify-start gap-1">
          <TabsTrigger value="products">Produits</TabsTrigger>
          <TabsTrigger value="sales">Ventes & statistiques</TabsTrigger>
          <TabsTrigger value="history">Historique mouvements</TabsTrigger>
          <TabsTrigger value="suppliers" className="gap-1">
            Fournisseurs{pendingDeliveries > 0 && <Badge className="h-5 px-1.5 text-[10px]">{pendingDeliveries}</Badge>}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="sales"><SalesPanel invoices={invoices} currency={primaryCurrency} value={toPrimary} /></TabsContent>

        <TabsContent value="suppliers" forceMount className="data-[state=inactive]:hidden">
          <SuppliersPanel products={products} onPendingCount={setPendingDeliveries}
            onStockChanged={() => { refetchProducts?.(); refetchMovements(); }} />
        </TabsContent>

        <TabsContent value="products" className="space-y-4">
          {/* Search + filters */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Nom, référence, catégorie, fournisseur..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={v => setStatusFilter(v as StatusFilter)}>
              <SelectTrigger className="sm:w-44" aria-label="Filtrer par niveau de stock"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les niveaux</SelectItem>
                <SelectItem value="out">En rupture</SelectItem>
                <SelectItem value="low">Stock faible</SelectItem>
                <SelectItem value="ok">Stock suffisant</SelectItem>
              </SelectContent>
            </Select>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="sm:w-44" aria-label="Filtrer par catégorie"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes catégories</SelectItem>
                {categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Products grid */}
          {filteredProducts.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredProducts.map(product => {
                const status = stockStatus(product);
                const margin = marginPercent(product.price, product.costPrice);
                return (
                  <Card key={product.id} className="group hover:shadow-lg transition-all duration-300 overflow-hidden border-0 shadow-md rounded-xl">
                    {product.imageUrl && <img src={product.imageUrl} alt={product.name} className="w-full h-44 object-contain bg-muted/30" loading="lazy" />}
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center text-primary-foreground ${status === 'ok' ? 'bg-gradient-to-br from-primary to-secondary' : status === 'out' ? 'bg-destructive' : 'bg-gradient-to-br from-amber-500 to-orange-500'}`}>
                            <Package className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <CardTitle className="text-base break-words">{product.name}</CardTitle>
                            {product.sku && <p className="text-xs text-muted-foreground font-mono truncate">{product.sku}</p>}
                          </div>
                        </div>
                        <div className="flex gap-1 shrink-0 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 transition-opacity">
                          <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Modifier ${product.name}`} onClick={() => openEditor(product)}>
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" aria-label={`Supprimer ${product.name}`} onClick={() => {
                            if (confirm(`Supprimer "${product.name}" ?`)) deleteProduct(product.id);
                          }}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {product.description && (
                        <p className="text-sm text-muted-foreground line-clamp-2">{product.description}</p>
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm text-muted-foreground">Prix de vente</span>
                        <span className="font-semibold text-right break-all">{product.price.toLocaleString('fr-FR')} {product.currency}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm text-muted-foreground">Prix d'achat</span>
                        <span className="text-sm text-right break-all">
                          {product.costPrice != null ? `${product.costPrice.toLocaleString('fr-FR')} ${product.currency}` : '—'}
                          {margin !== null && (
                            <Badge variant="outline" className={`ml-2 ${margin >= 0 ? 'border-green-500 text-green-700' : 'border-destructive text-destructive'}`}>
                              {margin > 0 ? '+' : ''}{margin}%
                            </Badge>
                          )}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">Stock</span>
                        <Badge variant={status === 'ok' ? 'secondary' : 'destructive'}>
                          {product.quantityInStock} {product.unit}{status === 'out' ? ' · rupture' : status === 'low' ? ' · faible' : ''}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {product.isListed && <Badge variant="secondary" className="gap-1"><Store className="w-3 h-3" />En boutique</Badge>}
                        {product.category && <Badge variant="outline" className="text-xs">{product.category}</Badge>}
                        {product.supplier && <Badge variant="outline" className="text-xs gap-1"><Truck className="w-3 h-3" />{product.supplier}</Badge>}
                      </div>
                      <Button className="w-full gap-2" disabled={product.quantityInStock <= 0} onClick={() => openSale(product.id)}><ShoppingCart className="h-4 w-4" />Vendre ce produit</Button>
                      <div className="flex gap-2 pt-2 border-t">
                        <Button variant="outline" size="sm" className="flex-1 gap-1 text-green-600" onClick={() => openAdjust(product, 'add')}>
                          <ArrowUp className="w-3 h-3" /> Entrée
                        </Button>
                        <Button variant="outline" size="sm" className="flex-1 gap-1 text-destructive" onClick={() => openAdjust(product, 'remove')} disabled={product.quantityInStock <= 0}>
                          <ArrowDown className="w-3 h-3" /> Sortie
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : (
            <Card className="text-center py-12 border-0 shadow-md">
              <CardContent>
                <Package className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
                <p className="text-muted-foreground mb-4">
                  {products.length ? 'Aucun produit ne correspond à ces filtres' : 'Aucun produit enregistré'}
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          {movementsLoading ? (
            <div className="flex items-center justify-center h-32">
              <div className="w-6 h-6 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : movements.length > 0 ? (
            <div className="space-y-2">
              {movements.map(m => (
                <Card key={m.id} className="border-0 shadow-sm">
                  <CardContent className="p-3 sm:p-4 flex items-center gap-3 sm:gap-4">
                    <div className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center text-primary-foreground ${
                      m.movementType === 'entry' ? 'bg-green-500' : m.movementType === 'exit' ? 'bg-destructive' : 'bg-primary'
                    }`}>
                      {m.movementType === 'entry' ? <ArrowUp className="w-5 h-5" /> : <ArrowDown className="w-5 h-5" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{m.productName || 'Produit'}</p>
                      <p className="text-xs text-muted-foreground truncate">{m.reason || (m.movementType === 'entry' ? 'Entrée' : 'Sortie')}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className={`font-bold ${m.movementType === 'entry' ? 'text-green-600' : 'text-destructive'}`}>
                        {m.movementType === 'entry' ? '+' : '-'}{m.quantity}
                      </p>
                      <p className="text-xs text-muted-foreground">{m.previousStock} → {m.newStock}</p>
                    </div>
                    <div className="hidden sm:block text-xs text-muted-foreground shrink-0">
                      <Clock className="w-3 h-3 inline mr-1" />
                      {new Date(m.createdAt).toLocaleDateString('fr-FR')}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="text-center py-12 border-0 shadow-md">
              <CardContent>
                <Clock className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
                <p className="text-muted-foreground">Aucun mouvement enregistré</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      <StockSaleDialog open={showSale} onOpenChange={setShowSale} products={products}
        initialProductId={saleProductId} defaultCurrency={primaryCurrency as Currency}
        convert={convert} onConfirm={confirmSale} />
      <SaleReceiptDialog invoice={saleReceipt} profile={profile}
        logoUrl={getDefaultTemplate('facture')?.logoUrl} template={posTemplate} onClose={() => setSaleReceipt(null)} />

      <ScanProductDialog
        open={showScan} onOpenChange={setShowScan} products={products} defaultCurrency={primaryCurrency}
        createProduct={createProduct} updateProduct={updateProduct} logMovement={logMovement}
        createExpense={createExpense} onDone={() => { refetchProducts?.(); refetchMovements(); }}
      />

      {/* Create/Edit Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="w-5 h-5 text-primary" />
              {editingProduct ? 'Modifier le produit' : 'Nouveau produit'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="p-photo">Photo du produit {!editingProduct && '*' } · JPEG, PNG, WebP · 1 Mo max</Label>
              {imageUrl ? <img src={imageUrl} alt="Photo du produit" className="w-full h-40 object-contain rounded-xl bg-muted/30" /> : <div className="h-24 flex items-center justify-center bg-muted/30 rounded-xl border border-dashed"><ImagePlus className="w-8 h-8 text-muted-foreground" /></div>}
              <Input id="p-photo" type="file" accept="image/jpeg,image/png,image/webp" disabled={photoLoading} onChange={async e => {
                const file = e.target.files?.[0]; e.target.value = ''; if (!file) return;
                setPhotoLoading(true);
                try { setImageUrl(await readProductImage(file)); } catch (err) { toast.error(err instanceof Error ? err.message : 'Image illisible'); }
                finally { setPhotoLoading(false); }
              }} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="p-name">Nom *</Label>
                <Input id="p-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom du produit" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="p-sku">SKU / Réf.</Label>
                <Input id="p-sku" value={sku} onChange={(e) => setSku(e.target.value)} placeholder="REF-001" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-desc">Description</Label>
              <Textarea id="p-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label htmlFor="p-price">Prix au détail</Label>
                <Input id="p-price" type="number" min="0" step="any" value={price || ''} onChange={(e) => setPrice(Number(e.target.value))} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="p-wholesale">Prix en gros</Label>
                <Input id="p-wholesale" type="number" min="0" step="any" value={wholesalePrice} onChange={(e) => setWholesalePrice(e.target.value === '' ? '' : Number(e.target.value))} placeholder="Facultatif" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="p-cost">Prix d'achat</Label>
                <Input id="p-cost" type="number" min="0" step="any" value={costPrice} onChange={(e) => setCostPrice(e.target.value === '' ? '' : Number(e.target.value))} placeholder="Facultatif" />
              </div>
              <div className="space-y-2">
                <Label>Devise</Label>
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger aria-label="Devise"><SelectValue /></SelectTrigger>
                  <SelectContent className="max-h-72">
                    {ALL_CURRENCIES.map((c) => (
                      <SelectItem key={c} value={c}>{c} — {CURRENCY_CONFIG[c].symbol}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {(() => {
              const m = marginPercent(price, costPrice === '' ? null : Number(costPrice));
              return m === null ? null : (
                <p className={`text-xs ${m >= 0 ? 'text-green-600' : 'text-destructive'}`}>
                  Marge : {(price - Number(costPrice)).toLocaleString('fr-FR')} {currency} par {unit || 'unité'} ({m}%)
                </p>
              );
            })()}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="p-qty">{editingProduct ? 'Quantité' : 'Quantité initiale'}</Label>
                <Input id="p-qty" type="number" min="0" value={quantityInStock || ''} onChange={(e) => setQuantityInStock(Number(e.target.value))} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="p-unit">Unité</Label>
                <Input id="p-unit" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="pièce" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="p-alert">Seuil alerte</Label>
                <Input id="p-alert" type="number" min="0" value={minStockAlert} onChange={(e) => setMinStockAlert(Number(e.target.value))} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="p-cat">Catégorie</Label>
                <Input id="p-cat" list="stock-categories" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Ex: Fournitures" />
                <datalist id="stock-categories">{categories.map(c => <option key={c} value={c} />)}</datalist>
              </div>
              <div className="space-y-2">
                <Label htmlFor="p-supplier">Fournisseur</Label>
                <Input id="p-supplier" value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="Facultatif" />
              </div>
            </div>
            <div className="border-t pt-4 space-y-3">
              <div className="flex items-center justify-between gap-3"><Label htmlFor="p-listed">Vendre sur FACELECT Boutique</Label><Switch id="p-listed" checked={isListed} onCheckedChange={setIsListed} /></div>
              {isListed && <div className="space-y-2"><Label htmlFor="p-order-phone">WhatsApp de commande (public)</Label><Input id="p-order-phone" type="tel" placeholder="+243…" value={orderPhone} onChange={e => setOrderPhone(e.target.value.replace(/[\s()-]/g, ''))} /><p className="text-xs text-muted-foreground">Ce numéro et les informations du produit seront visibles dans la boutique publique.</p></div>}
            </div>
            <div className="flex justify-end gap-3 pt-4">
              <Button variant="outline" onClick={() => setShowDialog(false)}>Annuler</Button>
              <Button onClick={handleSave} disabled={savingProduct || photoLoading} className="bg-gradient-to-r from-primary to-secondary text-primary-foreground">
                {editingProduct ? 'Mettre à jour' : 'Créer'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Adjust Stock Dialog */}
      <Dialog open={showAdjustDialog} onOpenChange={setShowAdjustDialog}>
        <DialogContent className="max-w-sm max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="break-words">
              {adjustType === 'add' ? 'Entrée de stock' : 'Sortie de stock'} — {adjustTarget?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Stock actuel : <strong>{adjustTarget?.quantityInStock} {adjustTarget?.unit}</strong>
            </p>
            <div className="space-y-2">
              <Label htmlFor="adj-qty">Quantité</Label>
              <Input id="adj-qty" type="number" value={adjustQty || ''} onChange={(e) => setAdjustQty(Number(e.target.value))} min={1} />
            </div>
            {adjustType === 'add' && (
              <div className="rounded-xl border p-3 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="adj-expense" className="text-sm">Enregistrer l'achat dans mes dépenses</Label>
                  <Switch id="adj-expense" checked={recordExpense} onCheckedChange={setRecordExpense} />
                </div>
                {recordExpense && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label htmlFor="adj-cost" className="text-xs">Prix d'achat unitaire ({adjustTarget?.currency})</Label>
                        <Input id="adj-cost" type="number" min="0" step="any" value={unitCost || ''} onChange={(e) => setUnitCost(Number(e.target.value))} />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="adj-supplier" className="text-xs">Fournisseur</Label>
                        <Input id="adj-supplier" value={adjustSupplier} onChange={(e) => setAdjustSupplier(e.target.value)} />
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {unitCost > 0 && adjustQty > 0
                        ? <>Dépense enregistrée : <strong>{(Math.round(unitCost * adjustQty * 100) / 100).toLocaleString('fr-FR')} {adjustTarget?.currency}</strong></>
                        : 'Indiquez le prix d\'achat pour créer la dépense.'}
                    </p>
                  </>
                )}
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="adj-reason">Raison (optionnel)</Label>
              <Input id="adj-reason" value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)} placeholder={adjustType === 'add' ? 'Ex: Achat fournisseur' : 'Ex: Produit abîmé'} />
            </div>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setShowAdjustDialog(false)}>Annuler</Button>
              <Button
                onClick={handleAdjust}
                disabled={adjustQty <= 0 || busy}
                variant={adjustType === 'add' ? 'default' : 'destructive'}
              >
                {adjustType === 'add' ? 'Ajouter' : 'Retirer'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Inventory Dialog */}
      <Dialog open={showInventory} onOpenChange={setShowInventory}>
        <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><ClipboardCheck className="w-5 h-5 text-primary" /> Inventaire physique</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">Saisissez la quantité comptée en rayon. Les écarts seront corrigés et notés dans l'historique.</p>
          <div className="space-y-2">
            {products.map(p => {
              const counted = counts[p.id];
              const diff = counted === undefined || counted === '' ? 0 : Math.round(Number(counted)) - p.quantityInStock;
              return (
                <div key={p.id} className="flex items-center gap-2 rounded-xl bg-muted/40 p-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{p.name}</p>
                    <p className="text-xs text-muted-foreground">Prévu : {p.quantityInStock} {p.unit}</p>
                  </div>
                  {diff !== 0 && (
                    <span className={`text-xs font-semibold ${diff > 0 ? 'text-green-600' : 'text-destructive'}`}>{diff > 0 ? '+' : ''}{diff}</span>
                  )}
                  <Input
                    type="number" min="0" className="w-24" aria-label={`Quantité comptée pour ${p.name}`}
                    value={counted ?? ''} onChange={e => setCounts(c => ({ ...c, [p.id]: e.target.value }))}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setShowInventory(false)}>Annuler</Button>
            <Button onClick={applyInventory} disabled={busy}>
              Valider ({inventoryChanges.length} écart{inventoryChanges.length > 1 ? 's' : ''})
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
