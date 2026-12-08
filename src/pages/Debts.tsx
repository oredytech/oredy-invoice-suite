import { EmojiIcon } from '@/components/common/EmojiIcon';
import { useState } from 'react';
import { useEffect } from 'react';
import {
  History, CreditCard, Plus, DollarSign, AlertTriangle, CheckCircle2,
  Clock, Trash2, Search, Banknote, MessageCircle, Mail, Phone, Send, RefreshCw,
} from 'lucide-react';
import { useDebts, Debt } from '@/hooks/useDebts';
import { useClients } from '@/hooks/useClients';
import { useProducts } from '@/hooks/useProducts';
import { useGlobalCurrency } from '@/hooks/useGlobalCurrency';
import { useCurrencyConverter } from '@/hooks/useCurrencyConverter';
import { ExtendedCurrency, CURRENCY_CONFIG, ALL_CURRENCIES } from '@/types/invoice';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { createPaymentRequest, buildPaymentUrl } from '@/lib/shwary';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { useOfflineProfile } from '@/hooks/useOfflineProfile';
import { supabase } from '@/integrations/supabase/client';
import { Pencil } from 'lucide-react';
import EditDebtDialog from '@/components/debts/EditDebtDialog';
import CreditCatalogPicker from '@/components/debts/CreditCatalogPicker';
import { useSubscriptionServices } from '@/hooks/useSubscriptionServices';
import { creditSaleTotals, creditDebtAddition, type CreditItem } from '@/lib/creditSale';

export default function Debts() {
  const { debts, loading, createDebt, updateDebt, addAmount, recordPayment, deleteDebt, getOverdueDebts } = useDebts();
  const [increaseTarget, setIncreaseTarget] = useState<Debt | null>(null);
  const [increaseAmount, setIncreaseAmount] = useState('');
  const [increaseDescription, setIncreaseDescription] = useState('');
  const [editTab, setEditTab] = useState<'edit' | 'history'>('edit');
  const [increaseCatalogId, setIncreaseCatalogId] = useState('');
  const [increaseQuantity, setIncreaseQuantity] = useState('1');
  const [increasePrice, setIncreasePrice] = useState('');
  const [increaseOperationId, setIncreaseOperationId] = useState('');
  const [increasing, setIncreasing] = useState(false);
  const [editDebt, setEditDebt] = useState<Debt | null>(null);
  const { clients } = useClients();
  const { products, refetch: refreshProducts } = useProducts();
  const { services } = useSubscriptionServices();
  const { user } = useOfflineAuth();
  const { profile } = useOfflineProfile();
  const { primaryCurrency } = useGlobalCurrency();
  const { convert, formatCurrency } = useCurrencyConverter();
  const [displayCurrency, setDisplayCurrency] = useState<ExtendedCurrency>(primaryCurrency);
  const formatDisplay = (amount: number, srcCurrency: string) =>
    formatCurrency(convert(amount, srcCurrency as ExtendedCurrency, displayCurrency), displayCurrency);
  const formatDisplayWithLocal = (amount: number, srcCurrency: string) => {
    const main = formatDisplay(amount, srcCurrency);
    if (srcCurrency === displayCurrency) return main;
    return `${main} (Soit : ${formatCurrency(amount, srcCurrency as ExtendedCurrency)})`;
  };
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [selectedDebt, setSelectedDebt] = useState<Debt | null>(null);
  const [paymentAmount, setPaymentAmount] = useState(0);
  const [filter, setFilter] = useState<string>('all');
  const [directionTab, setDirectionTab] = useState<'receivable' | 'payable'>('receivable');
  const [shwaryByDebt, setShwaryByDebt] = useState<Record<string, { status: string; failure_reason: string | null; updated_at: string }>>({});

  // Load latest Shwary payment_request per debt and refresh periodically
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const fetchStatuses = async () => {
      const { data } = await supabase
        .from('payment_requests' as any)
        .select('debt_id,status,failure_reason,updated_at')
        .eq('user_id', user.id)
        .not('debt_id', 'is', null)
        .order('updated_at', { ascending: false });
      if (cancelled || !data) return;
      const map: Record<string, any> = {};
      for (const row of data as any[]) {
        if (row.debt_id && !map[row.debt_id]) map[row.debt_id] = row;
      }
      setShwaryByDebt(map);
    };
    fetchStatuses();
    const t = setInterval(fetchStatuses, 6000);
    return () => { cancelled = true; clearInterval(t); };
  }, [user?.id]);

  // Form
  const [clientName, setClientName] = useState('');
  const [creditorName, setCreditorName] = useState('');
  const [totalAmount, setTotalAmount] = useState(0);
  const [currency, setCurrency] = useState('USD');
  const [dueDate, setDueDate] = useState('');
  const [debtDate, setDebtDate] = useState(() => new Date().toLocaleDateString('en-CA'));
  const [notes, setNotes] = useState('');
  const [clientWhatsapp, setClientWhatsapp] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [productService, setProductService] = useState('');
  const [catalogId, setCatalogId] = useState('');
  const [creditQuantity, setCreditQuantity] = useState(1);
  const [creditPrice, setCreditPrice] = useState(0);
  const [creating, setCreating] = useState(false);
  const creditProduct = products.find(p => `product:${p.id}` === catalogId);
  const creditService = services.find(s => `service:${s.id}` === catalogId);
  const creditItem: CreditItem | undefined = directionTab === 'receivable' && (creditProduct || creditService)
    ? { kind: creditProduct ? 'product' : 'service', id: creditProduct?.id || creditService?.id || '', quantity: creditQuantity, unitPrice: creditPrice }
    : undefined;
  const creditTotal = creditItem ? Math.round(creditQuantity * creditPrice * 100) / 100 : totalAmount;
  const selectCatalogItem = (id: string) => {
    setCatalogId(id); setCreditQuantity(1);
    const p = products.find(p => `product:${p.id}` === id);
    const s = services.find(s => `service:${s.id}` === id);
    setProductService(p?.name || s?.name || '');
    setCreditPrice(p?.price ?? s?.defaultPrice ?? 0);
    if (p || s) setCurrency(p?.currency || s?.defaultCurrency || 'USD');
  };

  const increaseProduct = products.find(p => `product:${p.id}` === increaseCatalogId);
  const increaseService = services.find(s => `service:${s.id}` === increaseCatalogId);
  const increaseItem: CreditItem | undefined = increaseProduct || increaseService
    ? { kind: increaseProduct ? 'product' : 'service', id: increaseProduct?.id || increaseService?.id || '', quantity: Number(increaseQuantity), unitPrice: Number(increasePrice) }
    : undefined;
  let increaseError = '';
  let increasePreview: ReturnType<typeof creditDebtAddition> | undefined;
  if (increaseItem && increaseTarget) {
    try { increasePreview = creditDebtAddition(increaseTarget, increaseItem, increaseProduct?.name || increaseService?.name || '', increaseProduct?.quantityInStock); }
    catch (error) { increaseError = (error as Error).message; }
  }
  const addedAmount = increaseItem ? (increasePreview ? Math.round(increaseItem.quantity * increaseItem.unitPrice * 100) / 100 : 0) : Number(increaseAmount);
  const selectIncreaseItem = (id: string) => {
    setIncreaseCatalogId(id); setIncreaseQuantity('1');
    const p = products.find(p => `product:${p.id}` === id);
    const s = services.find(s => `service:${s.id}` === id);
    const price = p?.price ?? s?.defaultPrice ?? 0;
    const sourceCurrency = p?.currency || s?.defaultCurrency || increaseTarget?.currency || 'USD';
    setIncreasePrice(String(Math.round(convert(price, sourceCurrency as ExtendedCurrency, (increaseTarget?.currency || 'USD') as ExtendedCurrency) * 1000000) / 1000000));
  };

  const currentDirection = directionTab;
  const debtsInDirection = debts.filter(d => (d.direction || 'receivable') === currentDirection);
  const overdueDebts = getOverdueDebts().filter(d => (d.direction || 'receivable') === currentDirection);
  // Total owed converted to primary currency
  const totalOwedDisplay = debtsInDirection
    .filter(d => d.status !== 'paid')
    .reduce((s, d) => s + convert(d.remainingAmount, d.currency as ExtendedCurrency, displayCurrency), 0);

  const filteredDebts = debtsInDirection.filter(d => {
    const today = new Date().toISOString().split('T')[0];
    const isOverdue = d.status !== 'paid' && d.dueDate < today;
    const effectiveStatus = isOverdue ? 'overdue' : d.status;
    if (filter !== 'all' && effectiveStatus !== filter) return false;
    const name = currentDirection === 'payable' ? (d.creditorName || d.clientName) : d.clientName;
    if (search && !name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const handleCreate = async () => {
    if (creating) return;
    const partyName = currentDirection === 'payable' ? creditorName : clientName;
    if (!partyName.trim() || !Number.isFinite(creditTotal) || creditTotal <= 0 || !dueDate) {
      toast.error('Remplissez tous les champs obligatoires');
      return;
    }
    if (creditItem) {
      try { creditSaleTotals(creditItem, creditProduct?.quantityInStock); }
      catch (e) { toast.error((e as Error).message); return; }
    }
    const client = currentDirection === 'receivable'
      ? clients.find(c => c.name.toLowerCase() === clientName.toLowerCase())
      : undefined;
    setCreating(true);
    try {
    const created = await createDebt({
      clientId: client?.id,
      clientName: partyName,
      creditorName: currentDirection === 'payable' ? creditorName : undefined,
      direction: currentDirection,
      totalAmount: creditTotal,
      paidAmount: 0,
      remainingAmount: creditTotal,
      currency,
      dueDate,
      createdAt: debtDate ? new Date(`${debtDate}T12:00:00`).toISOString() : undefined,
      status: 'pending',
      notes: notes || undefined,
      notificationSent: false,
      clientWhatsapp: clientWhatsapp || undefined,
      clientEmail: clientEmail || undefined,
      productService: creditItem ? `${productService} × ${creditQuantity}` : productService || undefined,
      creditItem,
    });
    if (!created) return;
    if (creditProduct) await refreshProducts();
    setShowCreate(false);
    resetForm();
    } finally { setCreating(false); }
  };

  const resetForm = () => {
    setClientName(''); setCreditorName(''); setTotalAmount(0); setNotes(''); setDueDate(''); setDebtDate(new Date().toLocaleDateString('en-CA'));
    setClientWhatsapp(''); setClientEmail(''); setProductService('');
    setCatalogId(''); setCreditQuantity(1); setCreditPrice(0);
  };

  const handlePayment = async () => {
    if (!selectedDebt || paymentAmount <= 0) return;
    await recordPayment(selectedDebt.id, paymentAmount);
    setShowPayment(false);
    setPaymentAmount(0);
  };

  // Message functions for debt collection
  const sendDebtWhatsApp = (debt: Debt) => {
    void sendDebtMessage(debt, 'whatsapp');
  };
  const sendDebtEmail = (debt: Debt) => {
    void sendDebtMessage(debt, 'email');
  };
  const sendDebtSMS = (debt: Debt) => {
    void sendDebtMessage(debt, 'sms');
  };

  const buildPayLink = async (debt: Debt): Promise<string | null> => {
    const merchantId = (profile as any)?.payoutPhone;
    if (!user || !merchantId || currentDirection !== 'receivable' || debt.remainingAmount <= 0) return null;
    const pr = await createPaymentRequest({
      userId: user.id,
      amount: debt.remainingAmount,
      currency: debt.currency,
      countryCode: (profile as any)?.shwaryCountry || 'DRC',
      debtId: debt.id,
      reference: debt.productService || 'Dette',
      description: `Règlement dette ${debt.clientName}`,
      recipientName: debt.clientName,
    });
    return pr ? buildPaymentUrl(pr.public_token) : null;
  };

  const sendDebtMessage = async (debt: Debt, channel: 'whatsapp' | 'email' | 'sms') => {
    const payUrl = await buildPayLink(debt);
    const payLine = payUrl ? `\n\nPayez en ligne via Mobile Money :\n${payUrl}` : '';
    const phone = debt.clientWhatsapp || '';
    const party = currentDirection === 'payable' ? (debt.creditorName || debt.clientName) : debt.clientName;
    const baseMsg = currentDirection === 'payable'
      ? `Bonjour ${party},\n\nJe vous confirme que je vous dois ${debt.remainingAmount.toLocaleString()} ${debt.currency}, échéance prévue le ${new Date(debt.dueDate).toLocaleDateString('fr-FR')}.\n${debt.productService ? `Concerne: ${debt.productService}\n` : ''}\nMerci de me communiquer les modalités de paiement si nécessaire.\n\nCordialement`
      : `Bonjour ${party},\n\nNous vous rappelons que votre dette de ${debt.remainingAmount.toLocaleString()} ${debt.currency} est due le ${new Date(debt.dueDate).toLocaleDateString('fr-FR')}.\n${debt.productService ? `Concerne: ${debt.productService}\n` : ''}\nMerci de régulariser votre situation.\n\nCordialement`;
    const msg = baseMsg + payLine;
    if (channel === 'whatsapp') {
      const url = phone
        ? `https://wa.me/${phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(msg)}`
        : `https://wa.me/?text=${encodeURIComponent(msg)}`;
      window.open(url, '_blank');
    } else if (channel === 'email') {
      const email = debt.clientEmail || '';
      const subject = currentDirection === 'payable' ? `Suivi de paiement - ${debt.remainingAmount.toLocaleString()} ${debt.currency}` : `Rappel de paiement - ${debt.remainingAmount.toLocaleString()} ${debt.currency}`;
      window.open(`mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(msg)}`, '_blank');
    } else {
      window.open(`sms:${debt.clientWhatsapp || ''}?body=${encodeURIComponent(msg)}`, '_blank');
    }
  };

  const statusConfig: Record<string, { label: string; color: string; icon: any }> = {
    pending: { label: 'En attente', color: 'bg-amber-500/20 text-amber-700', icon: Clock },
    partial: { label: 'Partiel', color: 'bg-blue-500/20 text-blue-700', icon: DollarSign },
    paid: { label: 'Payé', color: 'bg-green-500/20 text-green-700', icon: CheckCircle2 },
    overdue: { label: 'En retard', color: 'bg-red-500/20 text-red-700', icon: AlertTriangle },
  };

  const shwaryConfig: Record<string, { label: string; color: string; icon: any }> = {
    pending: { label: 'Mobile Money : en attente', color: 'bg-amber-500/20 text-amber-700', icon: Clock },
    submitted: { label: 'Mobile Money : en cours', color: 'bg-blue-500/20 text-blue-700', icon: Clock },
    completed: { label: 'Mobile Money : payé', color: 'bg-green-500/20 text-green-700', icon: CheckCircle2 },
    failed: { label: 'Mobile Money : échoué', color: 'bg-red-500/20 text-red-700', icon: AlertTriangle },
    cancelled: { label: 'Mobile Money : annulé', color: 'bg-red-500/20 text-red-700', icon: AlertTriangle },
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
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">Gestion des dettes</h1>
          <p className="text-muted-foreground mt-1 text-sm">Suivez les créances de vos clients et vos propres dettes</p>
        </div>
        <div className="flex gap-2">
          <Select value={displayCurrency} onValueChange={(v) => setDisplayCurrency(v as ExtendedCurrency)}>
            <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(Object.keys(CURRENCY_CONFIG) as ExtendedCurrency[]).map(c => (
                <SelectItem key={c} value={c}>Affichage : {c}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={() => setShowCreate(true)} className="gap-2 bg-gradient-to-r from-primary to-secondary text-white">
            <Plus className="w-4 h-4" /> {currentDirection === 'payable' ? 'Dette à payer' : 'Créance client'}
          </Button>
        </div>
      </div>

      {/* Direction tabs */}
      <Tabs value={directionTab} onValueChange={(v) => setDirectionTab(v as 'receivable' | 'payable')}>
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="receivable"><EmojiIcon e="💰" className="mr-1 h-4 w-4" />On me doit</TabsTrigger>
          <TabsTrigger value="payable"><EmojiIcon e="📤" className="mr-1 h-4 w-4" />Je dois</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-0 shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <CreditCard className="w-4 h-4 text-primary" />
              <p className="text-xs text-muted-foreground">{currentDirection === 'payable' ? 'Dettes à payer' : 'Créances'}</p>
            </div>
            <p className="text-2xl font-bold">{debtsInDirection.length}</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-red-500/10 to-red-500/5 border-0 shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="w-4 h-4 text-red-600" />
              <p className="text-xs text-muted-foreground">En retard</p>
            </div>
            <p className="text-2xl font-bold">{overdueDebts.length}</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-amber-500/10 to-amber-500/5 border-0 shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <DollarSign className="w-4 h-4 text-amber-600" />
              <p className="text-xs text-muted-foreground">{currentDirection === 'payable' ? 'À payer' : 'À recevoir'}</p>
            </div>
              <p className="text-2xl font-bold">{formatCurrency(totalOwedDisplay, displayCurrency)}</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-green-500/10 to-green-500/5 border-0 shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle2 className="w-4 h-4 text-green-600" />
              <p className="text-xs text-muted-foreground">Réglées</p>
            </div>
            <p className="text-2xl font-bold">{debtsInDirection.filter(d => d.status === 'paid').length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Overdue alert */}
      {overdueDebts.length > 0 && (
        <Card className="border-red-500/30 bg-red-50/50 dark:bg-red-950/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="w-5 h-5 text-red-600" />
              <span className="font-semibold text-red-700 dark:text-red-400">Paiements en retard</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {overdueDebts.map(d => (
                <Badge key={d.id} variant="outline" className="border-red-500 text-red-700 dark:text-red-400">
                  {(currentDirection === 'payable' ? (d.creditorName || d.clientName) : d.clientName)}: {d.remainingAmount.toLocaleString()} {d.currency}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder={currentDirection === 'payable' ? 'Rechercher un créancier...' : 'Rechercher un client...'} value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
        </div>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous</SelectItem>
            <SelectItem value="pending">En attente</SelectItem>
            <SelectItem value="partial">Partiel</SelectItem>
            <SelectItem value="overdue">En retard</SelectItem>
            <SelectItem value="paid">Payé</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Debts list */}
      {filteredDebts.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredDebts.map(debt => {
            const today = new Date().toISOString().split('T')[0];
            const isOverdue = debt.status !== 'paid' && debt.dueDate < today;
            const effectiveStatus = isOverdue ? 'overdue' : debt.status;
            const config = statusConfig[effectiveStatus] || statusConfig.pending;
            const Icon = config.icon;
            const progress = debt.totalAmount > 0 ? (debt.paidAmount / debt.totalAmount) * 100 : 0;

            return (
              <Card key={debt.id} className="group hover:shadow-lg transition-all border-0 shadow-md">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-base">{debt.clientName}</CardTitle>
                      <p className="text-xs text-muted-foreground mt-1">
                        Créée le {new Date(debt.createdAt).toLocaleDateString('fr-FR')} · Échéance: {new Date(debt.dueDate).toLocaleDateString('fr-FR')}
                      </p>
                      {debt.productService && (
                        <p className="text-xs text-primary mt-0.5"><EmojiIcon e="📦" className="mr-1 h-3 w-3" />{debt.productService}</p>
                      )}
                    </div>
                    <Badge className={`${config.color} border-0 gap-1`}>
                      <Icon className="w-3 h-3" /> {config.label}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {shwaryByDebt[debt.id] && shwaryConfig[shwaryByDebt[debt.id].status] && (
                    <div className="flex flex-col gap-1">
                      <Badge className={`${shwaryConfig[shwaryByDebt[debt.id].status].color} border-0 gap-1 w-fit`}>
                        {(() => { const SI = shwaryConfig[shwaryByDebt[debt.id].status].icon; return <SI className="w-3 h-3" />; })()}
                        {shwaryConfig[shwaryByDebt[debt.id].status].label}
                      </Badge>
                      {shwaryByDebt[debt.id].failure_reason && (
                        <p className="text-[10px] text-red-600">{shwaryByDebt[debt.id].failure_reason}</p>
                      )}
                      {['failed', 'cancelled'].includes(shwaryByDebt[debt.id].status) && debt.status !== 'paid' && currentDirection === 'receivable' && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1 text-amber-700 border-amber-500/40 w-fit"
                          onClick={async () => {
                            const url = await buildPayLink(debt);
                            if (!url) {
                              toast.error("Impossible de créer un nouveau lien (vérifiez votre numéro de réception Mobile Money)");
                              return;
                            }
                            toast.success('Nouveau lien de paiement généré');
                            window.open(url, '_blank');
                          }}
                        >
                          <RefreshCw className="w-3 h-3" /> Relancer le paiement
                        </Button>
                      )}
                    </div>
                  )}
                  <div className="flex justify-between text-sm gap-2">
                    <span className="text-muted-foreground shrink-0">Total:</span>
                    <span className="font-bold text-right text-xs">{formatDisplayWithLocal(debt.totalAmount, debt.currency)}</span>
                  </div>
                  <div className="flex justify-between text-sm gap-2">
                    <span className="text-muted-foreground shrink-0">Payé:</span>
                    <span className="text-green-600 font-medium text-right text-xs">{formatDisplayWithLocal(debt.paidAmount, debt.currency)}</span>
                  </div>
                  <div className="flex justify-between text-sm gap-2">
                    <span className="text-muted-foreground shrink-0">Reste:</span>
                    <span className="text-red-600 font-bold text-right text-xs">{formatDisplayWithLocal(debt.remainingAmount, debt.currency)}</span>
                  </div>
                  <Progress value={progress} className="h-2" />
                  <p className="text-xs text-muted-foreground text-right">{Math.round(progress)}% payé</p>
                  
                  {/* Contact info */}
                  {(debt.clientWhatsapp || debt.clientEmail) && (
                    <div className="text-xs text-muted-foreground space-y-0.5">
                      {debt.clientWhatsapp && <p><EmojiIcon e="📱" className="mr-1 h-3 w-3" />{debt.clientWhatsapp}</p>}
                      {debt.clientEmail && <p><EmojiIcon e="📧" className="mr-1 h-3 w-3" />{debt.clientEmail}</p>}
                    </div>
                  )}
                  
                  {debt.notes && <p className="text-xs text-muted-foreground italic">{debt.notes}</p>}
                  
                  {/* Actions */}
                  <div className="flex flex-wrap gap-2 pt-2 border-t">
                    <Button variant="outline" size="sm" className="gap-1" onClick={() => {
                      setIncreaseTarget(debt); setIncreaseAmount(''); setIncreaseDescription(''); setIncreaseCatalogId(''); setIncreaseQuantity('1'); setIncreasePrice(''); setIncreaseOperationId(crypto.randomUUID());
                    }}>
                      <Plus className="w-3 h-3" /> Ajouter un montant
                    </Button>
                    {debt.status !== 'paid' && (
                      <>
                        <Button
                          variant="outline" size="sm" className="flex-1 gap-1 text-green-600"
                          onClick={() => { setSelectedDebt(debt); setPaymentAmount(0); setShowPayment(true); }}
                        >
                          <Banknote className="w-3 h-3" /> Paiement
                        </Button>
                        {currentDirection === 'receivable' && (
                          <Button
                            variant="default" size="sm"
                            className="flex-1 gap-1 bg-gradient-to-r from-primary to-secondary text-white"
                            onClick={() => sendDebtWhatsApp(debt)}
                            title="Envoyer un lien de paiement par WhatsApp"
                          >
                            <Send className="w-3 h-3" /> Demander le paiement
                          </Button>
                        )}
                        <Button variant="outline" size="icon" className="h-8 w-8 text-green-600 border-green-500/30" onClick={() => sendDebtWhatsApp(debt)}>
                          <MessageCircle className="w-3 h-3" />
                        </Button>
                        <Button variant="outline" size="icon" className="h-8 w-8 text-blue-600 border-blue-500/30" onClick={() => sendDebtEmail(debt)}>
                          <Mail className="w-3 h-3" />
                        </Button>
                        <Button variant="outline" size="icon" className="h-8 w-8 text-purple-600 border-purple-500/30" onClick={() => sendDebtSMS(debt)}>
                          <Phone className="w-3 h-3" />
                        </Button>
                      </>
                    )}
                    <Button variant="outline" size="icon" className="h-8 w-8" title="Historique" aria-label="Historique" onClick={() => { setEditTab('history'); setEditDebt(debt); }}>
                      <History className="w-3 h-3" />
                    </Button>
                    <Button variant="outline" size="icon" className="h-8 w-8" title="Modifier" onClick={() => { setEditTab('edit'); setEditDebt(debt); }}>
                      <Pencil className="w-3 h-3" />
                    </Button>
                    <Button
                      variant="ghost" size="sm" className="text-destructive"
                      onClick={() => { if (confirm('Supprimer cette dette ?')) deleteDebt(debt.id); }}
                    >
                      <Trash2 className="w-3 h-3" />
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
            <CreditCard className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
            <p className="text-muted-foreground">{currentDirection === 'payable' ? 'Aucune dette à payer enregistrée' : 'Aucune créance enregistrée'}</p>
          </CardContent>
        </Card>
      )}

      {/* Create Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-primary" /> {currentDirection === 'payable' ? 'Nouvelle dette à payer' : 'Nouvelle créance client'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {currentDirection === 'receivable' ? (
              <div className="space-y-2">
                <Label>Client *</Label>
                <Input value={clientName} onChange={e => setClientName(e.target.value)} placeholder="Nom du client" list="debt-clients" />
                <datalist id="debt-clients">
                  {clients.map(c => <option key={c.id} value={c.name} />)}
                </datalist>
              </div>
            ) : (
              <div className="space-y-2">
                <Label>Créancier (à qui vous devez) *</Label>
                <Input value={creditorName} onChange={e => setCreditorName(e.target.value)} placeholder="Nom du fournisseur / personne" />
              </div>
            )}
            
            <div className="space-y-2">
              <Label htmlFor="debt-product-service">Produit / Service en crédit</Label>
              {currentDirection === 'receivable' && <CreditCatalogPicker products={products} services={services} value={catalogId} onChange={selectCatalogItem} />}
              <Input id="debt-product-service" disabled={!!creditItem} value={productService} onChange={e => setProductService(e.target.value)} placeholder="Ex: Sac de ciment x10" list="debt-products" />
              <datalist id="debt-products">
                {products.filter(p => p.isActive).map(p => <option key={p.id} value={p.name} />)}
                {services.filter(s => s.isActive).map(s => <option key={s.id} value={s.name} />)}
              </datalist>
            </div>

            {creditItem && <>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2"><Label htmlFor="credit-quantity">Quantité *</Label><Input id="credit-quantity" type="number" min={1} step={1} max={creditProduct?.quantityInStock} value={creditQuantity || ''} onChange={e => setCreditQuantity(Number(e.target.value))} /></div>
                <div className="space-y-2"><Label htmlFor="credit-price">Prix unitaire ({currency}) *</Label><Input id="credit-price" type="number" min="0.01" step="0.01" value={creditPrice || ''} onChange={e => setCreditPrice(Number(e.target.value))} /></div>
              </div>
              {creditProduct && <p className={creditQuantity > creditProduct.quantityInStock ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}>Stock : {creditProduct.quantityInStock} → {creditProduct.quantityInStock - creditQuantity} {creditProduct.unit}{creditQuantity > creditProduct.quantityInStock ? ' · Stock insuffisant' : ''}</p>}
            </>}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Montant *</Label>
                <Input aria-label="Montant du crédit" type="number" readOnly={!!creditItem} value={creditTotal || ''} onChange={e => setTotalAmount(Number(e.target.value))} />
              </div>
              <div className="space-y-2">
                <Label>Devise</Label>
                <Select value={currency} onValueChange={setCurrency} disabled={!!creditItem}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ALL_CURRENCIES.map((c) => (
                    <SelectItem key={c} value={c}>{c} — {CURRENCY_CONFIG[c].symbol}</SelectItem>
                  ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Date de création</Label>
                <Input type="date" value={debtDate} max={new Date().toLocaleDateString('en-CA')} onChange={e => setDebtDate(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Date d'échéance *</Label>
                <Input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} />
              </div>
            </div>
            
            {/* Contact info (optional) */}
            <div className="space-y-3 p-3 rounded-lg border bg-muted/20">
              <p className="text-sm font-medium text-muted-foreground"><EmojiIcon e="📞" className="mr-1 h-4 w-4" />{currentDirection === 'payable' ? 'Contact du créancier' : 'Contact du client'} (facultatif)</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">WhatsApp</Label>
                  <Input value={clientWhatsapp} onChange={e => setClientWhatsapp(e.target.value)} placeholder="+243..." className="text-sm" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Email</Label>
                  <Input type="email" value={clientEmail} onChange={e => setClientEmail(e.target.value)} placeholder="email@..." className="text-sm" />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} />
            </div>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setShowCreate(false)}>Annuler</Button>
              <Button disabled={creating} onClick={handleCreate} className="bg-gradient-to-r from-primary to-secondary text-primary-foreground">{creating ? 'Enregistrement…' : 'Créer'}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Payment Dialog */}
      <Dialog open={showPayment} onOpenChange={setShowPayment}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Enregistrer un paiement - {selectedDebt?.clientName}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Reste à payer: <strong>{selectedDebt?.remainingAmount.toLocaleString()} {selectedDebt?.currency}</strong>
            </p>
            <div className="space-y-2">
              <Label>Montant du paiement</Label>
              <Input
                type="number"
                value={paymentAmount || ''}
                onChange={e => setPaymentAmount(Number(e.target.value))}
                max={selectedDebt?.remainingAmount}
              />
            </div>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setShowPayment(false)}>Annuler</Button>
              <Button onClick={handlePayment} disabled={paymentAmount <= 0} className="bg-green-600 hover:bg-green-700 text-white">
                Confirmer
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <EditDebtDialog initialTab={editTab} debt={editDebt} open={!!editDebt} onOpenChange={(o) => !o && setEditDebt(null)} onSave={updateDebt} />
      <Dialog open={!!increaseTarget} onOpenChange={o => { if (!o && !increasing) setIncreaseTarget(null); }}>
        <DialogContent className="max-w-sm max-h-[90dvh] overflow-y-auto">
          <DialogHeader><DialogTitle>Ajouter un montant — {increaseTarget?.clientName}</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Dette actuelle : {increaseTarget?.totalAmount.toLocaleString()} {increaseTarget?.currency}</p>
          {increaseTarget?.direction !== 'payable' && <div className="space-y-2">
            <Label>Produit ou service</Label>
            <CreditCatalogPicker products={products} services={services} value={increaseCatalogId} onChange={selectIncreaseItem} />
          </div>}
          {increaseItem && <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2"><Label htmlFor="increase-quantity">Quantité</Label>
                <Input id="increase-quantity" type="number" min="1" step="1" max={increaseProduct?.quantityInStock} value={increaseQuantity} onChange={e => setIncreaseQuantity(e.target.value)} />
              </div>
              <div className="space-y-2"><Label htmlFor="increase-price">Prix unitaire ({increaseTarget?.currency})</Label>
                <Input id="increase-price" type="number" min="0.000001" step="any" value={increasePrice} onChange={e => setIncreasePrice(e.target.value)} />
              </div>
            </div>
            {increaseProduct && <p className="text-sm text-muted-foreground">Stock : {increaseProduct.quantityInStock} {increaseProduct.unit} → {increasePreview?.newStock ?? '—'}</p>}
            {increaseError && <p role="alert" className="text-sm text-destructive">{increaseError}</p>}
          </div>}
          <div className="space-y-2">
            <Label htmlFor="debt-increase">Montant à ajouter ({increaseTarget?.currency})</Label>
            <Input id="debt-increase" type="number" min="0.01" step="0.01" readOnly={!!increaseItem} value={increaseItem ? addedAmount || '' : increaseAmount} onChange={e => setIncreaseAmount(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="increase-description">Description (facultative)</Label>
            <Textarea id="increase-description" value={increaseDescription} onChange={e => setIncreaseDescription(e.target.value)} rows={2} />
          </div>
          <p className="text-sm break-words">Déjà payé : {increaseTarget?.paidAmount.toLocaleString()} {increaseTarget?.currency}</p>
          <p className="text-sm break-words">Nouveau total : {(Math.round(((increaseTarget?.totalAmount || 0) + (addedAmount || 0)) * 100) / 100).toLocaleString()} {increaseTarget?.currency}</p>
          <p className="text-sm font-semibold break-words">Reste à payer : {Math.max(0, Math.round(((increaseTarget?.totalAmount || 0) + (addedAmount || 0) - (increaseTarget?.paidAmount || 0)) * 100) / 100).toLocaleString()} {increaseTarget?.currency}</p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" disabled={increasing} onClick={() => setIncreaseTarget(null)}>Annuler</Button>
            <Button disabled={increasing || !!increaseError || !Number.isFinite(addedAmount) || addedAmount <= 0} onClick={async () => {
              if (!increaseTarget || increasing) return;
              setIncreasing(true);
              try {
                const addition = increaseItem ? { operationId: increaseOperationId, item: increaseItem, name: increaseProduct?.name || increaseService?.name || '' } : undefined;
                if (await addAmount(increaseTarget.id, addedAmount, addition, increaseDescription)) {
                  if (increaseProduct) await refreshProducts();
                  setIncreaseTarget(null);
                }
              }
              finally { setIncreasing(false); }
            }}>{increasing ? 'Enregistrement…' : 'Confirmer l’ajout'}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
