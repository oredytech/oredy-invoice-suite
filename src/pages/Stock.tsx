import { ALL_CURRENCIES, CURRENCY_CONFIG } from '@/types/invoice';
import { useState } from 'react';
import {
  Package, Plus, Trash2, Edit, AlertTriangle, Search,
  ArrowUp, ArrowDown, BarChart3, Clock,
} from 'lucide-react';
import { useProducts, Product } from '@/hooks/useProducts';
import { useStockMovements } from '@/hooks/useStockMovements';
import { useGlobalCurrency } from '@/hooks/useGlobalCurrency';
import { useCurrencyConverter } from '@/hooks/useCurrencyConverter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';

export default function Stock() {
  const { products, loading, createProduct, updateProduct, deleteProduct, adjustStock, getLowStockProducts } = useProducts();
  const { movements, loading: movementsLoading, logMovement, refetch: refetchMovements } = useStockMovements();
  const { primaryCurrency } = useGlobalCurrency();
  const { convert } = useCurrencyConverter();
  const [searchQuery, setSearchQuery] = useState('');
  const [showDialog, setShowDialog] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showAdjustDialog, setShowAdjustDialog] = useState(false);
  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [adjustQty, setAdjustQty] = useState(0);
  const [adjustType, setAdjustType] = useState<'add' | 'remove'>('add');
  const [adjustReason, setAdjustReason] = useState('');

  // Form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [sku, setSku] = useState('');
  const [price, setPrice] = useState(0);
  const [currency, setCurrency] = useState('USD');
  const [quantityInStock, setQuantityInStock] = useState(0);
  const [minStockAlert, setMinStockAlert] = useState(5);
  const [category, setCategory] = useState('');
  const [unit, setUnit] = useState('pièce');

  const filteredProducts = products.filter(p =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.sku?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.category?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const lowStockProducts = getLowStockProducts();
  const totalValue = products.reduce(
    (sum, p) => sum + convert(p.price * p.quantityInStock, p.currency as any, primaryCurrency as any),
    0
  );

  const resetForm = () => {
    setName(''); setDescription(''); setSku(''); setPrice(0);
    setCurrency('USD'); setQuantityInStock(0); setMinStockAlert(5);
    setCategory(''); setUnit('pièce'); setEditingProduct(null);
  };

  const openEditor = (product?: Product) => {
    if (product) {
      setEditingProduct(product);
      setName(product.name);
      setDescription(product.description || '');
      setSku(product.sku || '');
      setPrice(product.price);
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
    if (!name.trim()) {
      toast.error('Entrez le nom du produit');
      return;
    }

    const data = {
      name, description, sku, price, currency, quantityInStock,
      minStockAlert, category, unit, isActive: true,
    };

    if (editingProduct) {
      await updateProduct(editingProduct.id, data);
    } else {
      await createProduct(data);
    }

    setShowDialog(false);
    resetForm();
  };

  const handleAdjust = async () => {
    if (!adjustTarget || adjustQty <= 0) return;
    const change = adjustType === 'add' ? adjustQty : -adjustQty;
    const prevStock = adjustTarget.quantityInStock;
    const newStock = Math.max(0, prevStock + change);
    const success = await adjustStock(adjustTarget.id, change);
    if (success) {
      await logMovement({
        productId: adjustTarget.id,
        movementType: adjustType === 'add' ? 'entry' : 'exit',
        quantity: adjustQty,
        previousStock: prevStock,
        newStock,
        referenceType: 'manual',
        reason: adjustReason || (adjustType === 'add' ? 'Entrée manuelle' : 'Sortie manuelle'),
      });
      refetchMovements();
    }
    setShowAdjustDialog(false);
    setAdjustQty(0);
    setAdjustReason('');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">Gestion des stocks</h1>
          <p className="text-muted-foreground mt-1 text-sm">Gérez votre inventaire et vos produits</p>
        </div>
        <Button onClick={() => openEditor()} className="gap-2 bg-gradient-to-r from-primary to-secondary text-white">
          <Plus className="w-4 h-4" />
          Nouveau produit
        </Button>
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
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-secondary/10 to-secondary/5 border-0 shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <BarChart3 className="w-4 h-4 text-secondary" />
              <p className="text-xs text-muted-foreground">Valeur totale</p>
            </div>
            <p className="text-base sm:text-lg md:text-2xl font-bold break-all leading-tight">
              {Math.round(totalValue).toLocaleString()} <span className="text-xs sm:text-sm text-muted-foreground">{primaryCurrency}</span>
            </p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-amber-500/10 to-amber-500/5 border-0 shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <p className="text-xs text-muted-foreground">Stock faible</p>
            </div>
            <p className="text-2xl font-bold">{lowStockProducts.length}</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-green-500/10 to-green-500/5 border-0 shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <Package className="w-4 h-4 text-green-600" />
              <p className="text-xs text-muted-foreground">Total articles</p>
            </div>
            <p className="text-2xl font-bold">{products.reduce((s, p) => s + p.quantityInStock, 0)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Low stock alert */}
      {lowStockProducts.length > 0 && (
        <Card className="border-amber-500/30 bg-amber-50/50 dark:bg-amber-950/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="w-5 h-5 text-amber-600" />
              <span className="font-semibold text-amber-700 dark:text-amber-400">Alertes de stock bas</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {lowStockProducts.map(p => (
                <Badge key={p.id} variant="outline" className="border-amber-500 text-amber-700 dark:text-amber-400">
                  {p.name}: {p.quantityInStock} {p.unit}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="products" className="space-y-4">
        <TabsList>
          <TabsTrigger value="products">Produits</TabsTrigger>
          <TabsTrigger value="history">Historique mouvements</TabsTrigger>
        </TabsList>

        <TabsContent value="products" className="space-y-4">
          {/* Search */}
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Rechercher un produit..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* Products grid */}
          {filteredProducts.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredProducts.map(product => {
                const isLow = product.quantityInStock <= product.minStockAlert;
                return (
                  <Card key={product.id} className="group hover:shadow-lg transition-all duration-300 overflow-hidden border-0 shadow-md">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold ${isLow ? 'bg-gradient-to-br from-amber-500 to-orange-500' : 'bg-gradient-to-br from-primary to-secondary'}`}>
                            <Package className="w-5 h-5" />
                          </div>
                          <div>
                            <CardTitle className="text-base">{product.name}</CardTitle>
                            {product.sku && <p className="text-xs text-muted-foreground font-mono">{product.sku}</p>}
                          </div>
                        </div>
                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditor(product)}>
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => {
                            if (confirm(`Supprimer "${product.name}" ?`)) deleteProduct(product.id);
                          }}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {product.description && (
                        <p className="text-sm text-muted-foreground line-clamp-2">{product.description}</p>
                      )}
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">Prix:</span>
                        <span className="font-semibold">{product.price.toLocaleString()} {product.currency}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">Stock:</span>
                        <Badge variant={isLow ? 'destructive' : 'secondary'}>
                          {product.quantityInStock} {product.unit}
                        </Badge>
                      </div>
                      {product.category && (
                        <Badge variant="outline" className="text-xs">{product.category}</Badge>
                      )}
                      <div className="flex gap-2 pt-2 border-t">
                        <Button
                          variant="outline" size="sm" className="flex-1 gap-1 text-green-600"
                          onClick={() => { setAdjustTarget(product); setAdjustType('add'); setAdjustQty(0); setAdjustReason(''); setShowAdjustDialog(true); }}
                        >
                          <ArrowUp className="w-3 h-3" /> Entrée
                        </Button>
                        <Button
                          variant="outline" size="sm" className="flex-1 gap-1 text-red-600"
                          onClick={() => { setAdjustTarget(product); setAdjustType('remove'); setAdjustQty(0); setAdjustReason(''); setShowAdjustDialog(true); }}
                        >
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
                  {searchQuery ? 'Aucun produit trouvé' : 'Aucun produit enregistré'}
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
                  <CardContent className="p-4 flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white ${
                      m.movementType === 'entry' ? 'bg-green-500' : m.movementType === 'exit' ? 'bg-red-500' : 'bg-blue-500'
                    }`}>
                      {m.movementType === 'entry' ? <ArrowUp className="w-5 h-5" /> : <ArrowDown className="w-5 h-5" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{m.productName || 'Produit'}</p>
                      <p className="text-xs text-muted-foreground">{m.reason || (m.movementType === 'entry' ? 'Entrée' : 'Sortie')}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className={`font-bold ${m.movementType === 'entry' ? 'text-green-600' : 'text-red-600'}`}>
                        {m.movementType === 'entry' ? '+' : '-'}{m.quantity}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {m.previousStock} → {m.newStock}
                      </p>
                    </div>
                    <div className="text-xs text-muted-foreground shrink-0">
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

      {/* Create/Edit Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="w-5 h-5 text-primary" />
              {editingProduct ? 'Modifier le produit' : 'Nouveau produit'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Nom *</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom du produit" />
              </div>
              <div className="space-y-2">
                <Label>SKU / Réf.</Label>
                <Input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="REF-001" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Prix</Label>
                <Input type="number" value={price || ''} onChange={(e) => setPrice(Number(e.target.value))} />
              </div>
              <div className="space-y-2">
                <Label>Devise</Label>
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ALL_CURRENCIES.map((c) => (
                    <SelectItem key={c} value={c}>{c} — {CURRENCY_CONFIG[c].symbol}</SelectItem>
                  ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Unité</Label>
                <Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="pièce" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Quantité initiale</Label>
                <Input type="number" value={quantityInStock || ''} onChange={(e) => setQuantityInStock(Number(e.target.value))} />
              </div>
              <div className="space-y-2">
                <Label>Seuil alerte</Label>
                <Input type="number" value={minStockAlert} onChange={(e) => setMinStockAlert(Number(e.target.value))} />
              </div>
              <div className="space-y-2">
                <Label>Catégorie</Label>
                <Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Ex: Fournitures" />
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-4">
              <Button variant="outline" onClick={() => setShowDialog(false)}>Annuler</Button>
              <Button onClick={handleSave} className="bg-gradient-to-r from-primary to-secondary text-white">
                {editingProduct ? 'Mettre à jour' : 'Créer'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Adjust Stock Dialog */}
      <Dialog open={showAdjustDialog} onOpenChange={setShowAdjustDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {adjustType === 'add' ? '📦 Entrée de stock' : '📤 Sortie de stock'} - {adjustTarget?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Stock actuel: <strong>{adjustTarget?.quantityInStock} {adjustTarget?.unit}</strong>
            </p>
            <div className="space-y-2">
              <Label>Quantité</Label>
              <Input type="number" value={adjustQty || ''} onChange={(e) => setAdjustQty(Number(e.target.value))} min={1} />
            </div>
            <div className="space-y-2">
              <Label>Raison (optionnel)</Label>
              <Input value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)} placeholder="Ex: Achat fournisseur" />
            </div>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setShowAdjustDialog(false)}>Annuler</Button>
              <Button
                onClick={handleAdjust}
                disabled={adjustQty <= 0}
                className={adjustType === 'add'
                  ? 'bg-green-600 hover:bg-green-700 text-white'
                  : 'bg-red-600 hover:bg-red-700 text-white'}
              >
                {adjustType === 'add' ? 'Ajouter' : 'Retirer'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
