import { EmojiIcon } from '@/components/common/EmojiIcon';
import { useState, useMemo } from 'react';
import { isRealInvoice, needsPayment, collectedAmount } from '@/lib/moneyTotals';
import { amountDue } from '@/lib/invoiceAdvance';
import { useNavigate } from 'react-router-dom';
import { Plus, Receipt, Trash2, Edit, TrendingUp, TrendingDown, DollarSign, AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Package, FileText, ExternalLink, Share2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useExpenses, Expense } from '@/hooks/useExpenses';
import { useInvoices } from '@/hooks/useInvoices';
import { useProducts } from '@/hooks/useProducts';
import { useCurrencyConverter } from '@/hooks/useCurrencyConverter';
import { useGlobalCurrency } from '@/hooks/useGlobalCurrency';
import { useOfflineTemplates } from '@/hooks/useOfflineTemplates';
import ShareDialog from '@/components/invoice/ShareDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import FixedChargesPanel from '@/components/expenses/FixedChargesPanel';
import { useFixedCharges } from '@/hooks/useFixedCharges';
import { monthKey, unpaidFixedTotal } from '@/lib/fixedCharges';

const CURRENCIES = ['USD', 'EUR', 'CDF', 'XAF', 'XOF', 'GBP'];
const CATEGORIES = ['Achat', 'Sous-traitance', 'Hébergement', 'Domaine', 'Marketing', 'Logiciel', 'Matériel', 'Transport', 'Autre'];
const EXPENSE_TYPES: { value: Expense['expenseType']; label: string }[] = [
  { value: 'invoice', label: 'Liée à une facture' },
  { value: 'business', label: 'Entreprise (générale)' },
  { value: 'stock', label: 'Stock / Approvisionnement' },
  { value: 'personal', label: 'Personnelle' },
  { value: 'other', label: 'Autre' },
];

export default function Expenses() {
  const { expenses, loading, createExpense, updateExpense, deleteExpense } = useExpenses();
  const { invoices } = useInvoices();
  const { products } = useProducts();
  const { convert, formatCurrency } = useCurrencyConverter();
  const { primaryCurrency, formatPrimary, convertToPrimary } = useGlobalCurrency();
  const { templates, getDefaultTemplate } = useOfflineTemplates();
  const navigate = useNavigate();
  const fixed = useFixedCharges();
  const { charges } = fixed;

  const [showDialog, setShowDialog] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [displayCurrency, setDisplayCurrency] = useState<'primary' | string>('primary');
  const [showProfitDetails, setShowProfitDetails] = useState(false);
  const [shareInvoiceId, setShareInvoiceId] = useState<string | null>(null);

  const [form, setForm] = useState<Partial<Expense>>({
    invoiceId: '', expenseType: 'invoice', description: '', category: 'Achat',
    amount: 0, currency: primaryCurrency,
    expenseDate: new Date().toISOString().slice(0, 10),
    supplier: '', paymentMethod: '', notes: '',
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      invoiceId: '', expenseType: 'invoice', description: '', category: 'Achat',
      amount: 0, currency: primaryCurrency,
      expenseDate: new Date().toISOString().slice(0, 10),
      supplier: '', paymentMethod: '', notes: '',
    });
    setShowDialog(true);
  };

  const openEdit = (e: Expense) => {
    setEditing(e);
    setForm({ ...e });
    setShowDialog(true);
  };

  const handleSubmit = async () => {
    if (form.expenseType === 'invoice' && !form.invoiceId) return;
    if (!form.description) return;
    if (editing) {
      await updateExpense(editing.id, form);
    } else {
      await createExpense(form);
    }
    setShowDialog(false);
  };

  const shareInvoice = useMemo(
    () => invoices.find(i => i.id === shareInvoiceId) || null,
    [shareInvoiceId, invoices]
  );
  const shareTemplate = useMemo(() => {
    if (!shareInvoice) return null;
    if (shareInvoice.templateId) {
      const t = templates.find(t => t.id === shareInvoice.templateId);
      if (t) return t;
    }
    return getDefaultTemplate(shareInvoice.documentType) || templates[0] || null;
  }, [shareInvoice, templates, getDefaultTemplate]);

  // Group expenses by invoice + compute profit
  const profitByInvoice = useMemo(() => {
    return invoices.map(inv => {
      const related = expenses.filter(e => e.invoiceId === inv.id && e.expenseType === 'invoice');
      const totalExpensesNative = related.reduce((sum, e) => {
        // convert to invoice currency
        return sum + convert(e.amount, e.currency as any, inv.currency as any);
      }, 0);
      const profit = inv.total - totalExpensesNative;
      return { invoice: inv, expenses: related, totalExpenses: totalExpensesNative, profit };
    }).filter(r => r.expenses.length > 0)
      .sort((a, b) => new Date(b.invoice.date).getTime() - new Date(a.invoice.date).getTime());
  }, [invoices, expenses, convert]);

  // Global stats
  const globalStats = useMemo(() => {
    const target = (displayCurrency === 'native' || displayCurrency === 'primary')
      ? primaryCurrency
      : displayCurrency;
    const totalRevenue = invoices.reduce((s, i) => s + convert(collectedAmount(i), i.currency as any, target as any), 0);
    const totalExpenses = expenses.reduce((s, e) => s + convert(e.amount, e.currency as any, target as any), 0);
    // Fixed charges already paid are recorded as expenses; only unpaid months (up to now) are added here.
    const unpaidFixed = unpaidFixedTotal(charges, expenses, monthKey(new Date()), convert as any, target);
    return { totalRevenue, totalExpenses, unpaidFixed, profit: totalRevenue - totalExpenses - unpaidFixed, currency: target };
  }, [invoices, expenses, charges, convert, displayCurrency, primaryCurrency]);

  // Live profit preview for the selected invoice in the dialog
  const profitPreview = useMemo(() => {
    if (!form.invoiceId) return null;
    const inv = invoices.find(i => i.id === form.invoiceId);
    if (!inv) return null;
    // Sum existing expenses on this invoice (excluding the one being edited)
    const others = expenses.filter(e => e.invoiceId === inv.id && e.id !== editing?.id);
    const otherExpensesInInvoiceCcy = others.reduce(
      (s, e) => s + convert(e.amount, e.currency as any, inv.currency as any), 0
    );
    const currentInInvoiceCcy = convert(Number(form.amount) || 0, (form.currency || 'USD') as any, inv.currency as any);
    const totalExpenses = otherExpensesInInvoiceCcy + currentInInvoiceCcy;
    const profit = inv.total - totalExpenses;
    return { inv, others, otherExpensesInInvoiceCcy, currentInInvoiceCcy, totalExpenses, profit };
  }, [form.invoiceId, form.amount, form.currency, invoices, expenses, editing, convert]);

  // Top recap (entrées : factures + stock)
  const topRecap = useMemo(() => {
    const target = (displayCurrency === 'primary' ? primaryCurrency : displayCurrency) as any;
    const invoicesIn = invoices.filter(isRealInvoice).reduce((s, i) => s + convert(i.total, i.currency as any, target), 0);
    const paidIn = invoices
      .reduce((s, i) => s + convert(collectedAmount(i), i.currency as any, target), 0);
    const stockValue = products.reduce(
      (s, p) => s + convert((p.price || 0) * (p.quantityInStock || 0), ((p as any).currency || 'USD') as any, target),
      0
    );
    return { invoicesIn, paidIn, stockValue, currency: target, count: invoices.filter(isRealInvoice).length, productsCount: products.length };
  }, [invoices, products, convert, displayCurrency, primaryCurrency]);

  if (loading) return <div className="flex justify-center py-12"><div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" /></div>;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">Dépenses & Bénéfices</h1>
          <p className="text-muted-foreground mt-1 text-sm">Liez chaque dépense à une facture pour calculer les bénéfices automatiquement</p>
        </div>
        <div className="flex gap-2">
          <Select value={displayCurrency} onValueChange={setDisplayCurrency}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="primary">Devise principale ({primaryCurrency})</SelectItem>
              {CURRENCIES.map(c => <SelectItem key={c} value={c}>Convertir en {c}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button onClick={openCreate} className="gap-2"><Plus className="w-4 h-4" /> Nouvelle dépense</Button>
        </div>
      </div>

      {/* Top recap : entrées (factures + stock) */}
      <Card className="border-0 shadow-md bg-gradient-to-r from-primary/5 to-secondary/5">
        <CardContent className="p-4 grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <p className="text-xs text-muted-foreground flex items-center gap-1"><FileText className="w-3 h-3" /> Factures ({topRecap.count})</p>
            <p className="text-lg font-bold">{formatCurrency(topRecap.invoicesIn, topRecap.currency)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Factures payées</p>
            <p className="text-lg font-bold text-primary">{formatCurrency(topRecap.paidIn, topRecap.currency)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground flex items-center gap-1"><Package className="w-3 h-3" /> Stock ({topRecap.productsCount})</p>
            <p className="text-lg font-bold">{formatCurrency(topRecap.stockValue, topRecap.currency)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Total entrées</p>
            <p className="text-lg font-bold text-secondary">{formatCurrency(topRecap.invoicesIn + topRecap.stockValue, topRecap.currency)}</p>
          </div>
        </CardContent>
      </Card>

      {/* Global stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card><CardContent className="p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0"><p className="text-xs text-muted-foreground">Revenus (factures)</p>
              <p className="text-xl md:text-2xl font-bold break-words">{formatCurrency(globalStats.totalRevenue, globalStats.currency as any)}</p></div>
            <DollarSign className="w-8 h-8 text-primary shrink-0" />
          </div></CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0"><p className="text-xs text-muted-foreground">Dépenses totales</p>
              <p className="text-xl md:text-2xl font-bold text-destructive break-words">{formatCurrency(globalStats.totalExpenses, globalStats.currency as any)}</p></div>
            <TrendingDown className="w-8 h-8 text-destructive shrink-0" />
          </div></CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0"><p className="text-xs text-muted-foreground">Charges fixes non payées</p>
              <p className="text-xl md:text-2xl font-bold text-amber-600 break-words">{formatCurrency(globalStats.unpaidFixed, globalStats.currency as any)}</p></div>
            <AlertTriangle className="w-8 h-8 text-amber-600 shrink-0" />
          </div></CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0"><p className="text-xs text-muted-foreground">Bénéfice net (après charges)</p>
              <p className={`text-xl md:text-2xl font-bold break-words ${globalStats.profit >= 0 ? 'text-green-600' : 'text-destructive'}`}>
                {formatCurrency(globalStats.profit, globalStats.currency as any)}</p></div>
            <TrendingUp className={`w-8 h-8 shrink-0 ${globalStats.profit >= 0 ? 'text-green-600' : 'text-destructive'}`} />
          </div></CardContent></Card>
      </div>

      <Tabs defaultValue="by-invoice">
        <TabsList className="w-full sm:w-auto overflow-x-auto justify-start">
          <TabsTrigger value="by-invoice">Par facture</TabsTrigger>
          <TabsTrigger value="all">Toutes les dépenses</TabsTrigger>
          <TabsTrigger value="fixed">Charges fixes</TabsTrigger>
        </TabsList>

        <TabsContent value="fixed" className="mt-4">
          <FixedChargesPanel
            expenses={expenses}
            invoices={invoices.map(i => ({ total: i.total, currency: i.currency, date: i.date }))}
            createExpense={createExpense}
            deleteExpense={deleteExpense}
            convert={convert as any}
            formatCurrency={formatCurrency as any}
            target={globalStats.currency}
            defaultCurrency={primaryCurrency}
            fixed={fixed}
          />
        </TabsContent>

        <TabsContent value="by-invoice" className="space-y-4 mt-4">
          {profitByInvoice.length === 0 ? (
            <Card><CardContent className="py-12 text-center text-muted-foreground">
              <Receipt className="w-12 h-12 mx-auto mb-2 opacity-30" />
              Aucune dépense liée à une facture pour le moment.
            </CardContent></Card>
          ) : profitByInvoice.map(row => (
            <Card key={row.invoice.id} className="border-0 shadow-md">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">
                    {row.invoice.invoiceNumber} — {row.invoice.clientName}
                  </CardTitle>
                  <Badge className={row.profit >= 0 ? 'bg-green-500/20 text-green-700 border-0' : 'bg-destructive/20 text-destructive border-0'}>
                    Bénéfice : {formatCurrency(row.profit, row.invoice.currency as any)}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Facturé {formatCurrency(row.invoice.total, row.invoice.currency as any)} — Dépenses {formatCurrency(row.totalExpenses, row.invoice.currency as any)}
                </p>
              </CardHeader>
              <CardContent className="space-y-2">
                {row.expenses.map(e => (
                  <div key={e.id} className="flex items-center justify-between p-2 rounded-lg bg-muted/30">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{e.description}</p>
                      <p className="text-xs text-muted-foreground">{e.category} · {e.supplier || '—'} · {new Date(e.expenseDate).toLocaleDateString('fr-FR')}</p>
                    </div>
                    <div className="text-right mr-2">
                      <p className="text-sm font-bold">{formatCurrency(e.amount, e.currency as any)}</p>
                    </div>
                    <Button variant="ghost" size="sm" title="Ouvrir la facture" onClick={() => navigate(`/edit/${e.invoiceId}`)}><ExternalLink className="w-3 h-3" /></Button>
                    <Button variant="ghost" size="sm" onClick={() => openEdit(e)}><Edit className="w-3 h-3" /></Button>
                    <Button variant="ghost" size="sm" className="text-destructive" onClick={() => deleteExpense(e.id)}><Trash2 className="w-3 h-3" /></Button>
                  </div>
                ))}
                <div className="flex justify-end pt-1">
                  <Button variant="outline" size="sm" className="gap-1" onClick={() => setShareInvoiceId(row.invoice.id)}>
                    <Share2 className="w-3 h-3" /> Partager la facture
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="all" className="mt-4">
          {expenses.length === 0 ? (
            <Card><CardContent className="py-12 text-center text-muted-foreground">Aucune dépense enregistrée.</CardContent></Card>
          ) : (
            <div className="grid gap-2">
              {expenses.map(e => {
                const inv = invoices.find(i => i.id === e.invoiceId);
                return (
                  <Card key={e.id} className="border-0 shadow-sm">
                    <CardContent className="p-3 flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium">{e.description}</p>
                        <p className="text-xs text-muted-foreground">
                          {e.category} · {inv ? `${inv.invoiceNumber} - ${inv.clientName}` : e.recurringExpenseId ? 'Charge fixe' : e.invoiceId ? 'Facture supprimée' : (EXPENSE_TYPES.find(t => t.value === e.expenseType)?.label || 'Hors facture')} · {new Date(e.expenseDate).toLocaleDateString('fr-FR')}
                        </p>
                      </div>
                      <p className="font-bold mr-2">{formatCurrency(e.amount, e.currency as any)}</p>
                      {e.invoiceId && (
                        <Button variant="ghost" size="sm" title="Ouvrir la facture" onClick={() => navigate(`/edit/${e.invoiceId}`)}><ExternalLink className="w-4 h-4" /></Button>
                      )}
                      {e.invoiceId && (
                        <Button variant="ghost" size="sm" title="Partager la facture" onClick={() => setShareInvoiceId(e.invoiceId!)}><Share2 className="w-4 h-4" /></Button>
                      )}
                      <Button variant="ghost" size="sm" onClick={() => openEdit(e)}><Edit className="w-4 h-4" /></Button>
                      <Button variant="ghost" size="sm" className="text-destructive" onClick={() => deleteExpense(e.id)}><Trash2 className="w-4 h-4" /></Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? 'Modifier la dépense' : 'Nouvelle dépense'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label>Type de dépense *</Label>
              <Select
                value={form.expenseType || 'invoice'}
                onValueChange={v => setForm(f => ({ ...f, expenseType: v as Expense['expenseType'], invoiceId: v === 'invoice' ? f.invoiceId : '' }))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {EXPENSE_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {form.expenseType === 'invoice' && (
              <div className="space-y-2">
                <Label>Facture liée *</Label>
                <Select value={form.invoiceId || ''} onValueChange={v => setForm(f => ({ ...f, invoiceId: v }))}>
                  <SelectTrigger><SelectValue placeholder="Choisissez une facture" /></SelectTrigger>
                  <SelectContent>
                    {invoices.map(i => (
                      <SelectItem key={i.id} value={i.id}>
                        {i.invoiceNumber} — {i.clientName} ({formatCurrency(i.total, i.currency as any)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {invoices.length === 0 && <p className="text-xs text-muted-foreground">Créez d'abord une facture pour pouvoir y lier une dépense.</p>}
              </div>
            )}
            <div className="space-y-2">
              <Label>Description *</Label>
              <Input value={form.description || ''} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Ex: Achat nom de domaine + hébergement" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Catégorie</Label>
                <Select value={form.category || ''} onValueChange={v => setForm(f => ({ ...f, category: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Date</Label>
                <Input type="date" value={form.expenseDate || ''} onChange={e => setForm(f => ({ ...f, expenseDate: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Montant *</Label>
                <Input type="number" step="0.01" value={form.amount || 0} onChange={e => setForm(f => ({ ...f, amount: Number(e.target.value) }))} />
              </div>
              <div className="space-y-2">
                <Label>Devise</Label>
                <Select value={form.currency || 'USD'} onValueChange={v => setForm(f => ({ ...f, currency: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{CURRENCIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Fournisseur</Label>
              <Input value={form.supplier || ''} onChange={e => setForm(f => ({ ...f, supplier: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea value={form.notes || ''} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>

            {profitPreview && (
              <Alert className={profitPreview.profit >= 0 ? 'border-green-500/40 bg-green-500/5' : 'border-destructive/40 bg-destructive/5'}>
                {profitPreview.profit >= 0 ? <CheckCircle2 className="w-4 h-4 text-green-600" /> : <AlertTriangle className="w-4 h-4 text-destructive" />}
                <AlertDescription className="space-y-1 text-xs">
                  <div className="font-semibold">Validation bénéfice — {profitPreview.inv.invoiceNumber} ({profitPreview.inv.currency})</div>
                  <div className="flex justify-between"><span>Total facturé</span><span>{formatCurrency(profitPreview.inv.total, profitPreview.inv.currency as any)}</span></div>
                  <div className="flex justify-between"><span>Autres dépenses (converties)</span><span>− {formatCurrency(profitPreview.otherExpensesInInvoiceCcy, profitPreview.inv.currency as any)}</span></div>
                  <div className="flex justify-between"><span>Cette dépense (convertie)</span><span>− {formatCurrency(profitPreview.currentInInvoiceCcy, profitPreview.inv.currency as any)}</span></div>
                  <div className="flex justify-between font-bold pt-1 border-t">
                    <span>Bénéfice estimé</span>
                    <span className={profitPreview.profit >= 0 ? 'text-green-600' : 'text-destructive'}>
                      {formatCurrency(profitPreview.profit, profitPreview.inv.currency as any)}
                    </span>
                  </div>
                  {profitPreview.profit < 0 && (
                    <p className="text-destructive"><EmojiIcon e="⚠" /> Les dépenses dépassent le total facturé.</p>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowProfitDetails(s => !s)}
                    className="flex items-center gap-1 text-primary hover:underline pt-1"
                  >
                    {showProfitDetails ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    {showProfitDetails ? 'Masquer le détail des dépenses' : `Voir le détail (${profitPreview.others.length} dépense${profitPreview.others.length > 1 ? 's' : ''} liée${profitPreview.others.length > 1 ? 's' : ''})`}
                  </button>
                  {showProfitDetails && (
                    <div className="mt-2 space-y-1 bg-muted/40 rounded-lg p-2">
                      {profitPreview.others.length === 0 ? (
                        <p className="text-muted-foreground italic">Aucune dépense existante sur cette facture.</p>
                      ) : profitPreview.others.map(e => {
                        const conv = convert(e.amount, e.currency as any, profitPreview.inv.currency as any);
                        return (
                          <div key={e.id} className="flex justify-between gap-2 items-center">
                            <span className="truncate flex-1">• {e.description} <span className="text-muted-foreground">({e.category || '—'})</span></span>
                            <span className="whitespace-nowrap">
                              {formatCurrency(e.amount, e.currency as any)}
                              {e.currency !== profitPreview.inv.currency && (
                                <span className="text-muted-foreground"> → {formatCurrency(conv, profitPreview.inv.currency as any)}</span>
                              )}
                            </span>
                            <button
                              type="button"
                              onClick={() => { setShowDialog(false); navigate(`/edit/${e.invoiceId}`); }}
                              className="text-primary hover:underline inline-flex items-center"
                              title="Ouvrir la facture liée"
                            >
                              <ExternalLink className="w-3 h-3" />
                            </button>
                          </div>
                        );
                      })}
                      {form.amount && Number(form.amount) > 0 && (
                        <div className="flex justify-between gap-2 pt-1 border-t border-border/50 font-semibold">
                          <span>+ Cette dépense ({form.currency})</span>
                          <span>
                            {formatCurrency(Number(form.amount), (form.currency || 'USD') as any)}
                            {form.currency !== profitPreview.inv.currency && (
                              <span className="text-muted-foreground"> → {formatCurrency(profitPreview.currentInInvoiceCcy, profitPreview.inv.currency as any)}</span>
                            )}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </AlertDescription>
              </Alert>
            )}

            <div className="flex gap-2 pt-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowDialog(false)}>Annuler</Button>
              <Button className="flex-1" onClick={handleSubmit} disabled={(form.expenseType === 'invoice' && !form.invoiceId) || !form.description}>
                {editing ? 'Mettre à jour' : 'Enregistrer'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Share invoice dialog */}
      <ShareDialog
        open={!!shareInvoice}
        onOpenChange={(open) => !open && setShareInvoiceId(null)}
        invoice={shareInvoice || {}}
        template={shareTemplate}
      />
    </div>
  );
}