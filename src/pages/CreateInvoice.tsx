import { EmojiIcon } from '@/components/common/EmojiIcon';
import { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Plus,
  Trash2,
  Download,
  MessageCircle,
  Mail,
  Send,
  Phone,
  Eye,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import { useOfflineInvoices } from '@/hooks/useOfflineInvoices';
import { useOfflineProfile } from '@/hooks/useOfflineProfile';
import { useOfflineTemplates, DEFAULT_TEMPLATE } from '@/hooks/useOfflineTemplates';
import { useClients } from '@/hooks/useClients';
import { useSubscriptions, calculateDueDate } from '@/hooks/useSubscriptions';
import { useProducts, Product } from '@/hooks/useProducts';
import { useStockMovements } from '@/hooks/useStockMovements';
import { useDebts } from '@/hooks/useDebts';
import { Invoice, InvoiceItem, DocumentType, PaymentStatus, Currency, RecurrenceFrequency, ALL_CURRENCIES, CURRENCY_CONFIG } from '@/types/invoice';
import { ClientWithStats } from '@/types/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import InvoicePreview from '@/components/invoice/InvoicePreview';
import { ClientSelector } from '@/components/invoice/ClientSelector';
import { SubscriptionOptions } from '@/components/invoice/SubscriptionOptions';
import { PreviewDialog } from '@/components/invoice/PreviewDialog';
import { ProductSelector } from '@/components/invoice/ProductSelector';
import { generateOptimizedPDF } from '@/lib/pdfGenerator';
import { validateSaleQuantities } from '@/lib/productSales';
import { useCurrencyConverter } from '@/hooks/useCurrencyConverter';
import { computeInvoiceBalance, statusWithAdvance } from '@/lib/invoiceAdvance';

const defaultNote =
  "Si le paiement n'est pas effectué dans un mois suivant la date d'échéance, des pénalités pourront être appliquées ou le site web pourra être supprimé.";

export default function CreateInvoice() {
  const navigate = useNavigate();
  const location = useLocation();
  const { convert } = useCurrencyConverter();
  const saleInitialized = useRef(false);
  const { addInvoice, invoices } = useOfflineInvoices();
  const { templates, getDefaultTemplate, getNextInvoiceNumber, incrementInvoiceNumber } =
    useOfflineTemplates();
  const { clients, createClient, getClientByName } = useClients();
  const { createSubscription } = useSubscriptions();
  const { products, adjustStock } = useProducts();
  const { logMovement } = useStockMovements();
  const { createDebt } = useDebts();
  const { profile: companyProfile } = useOfflineProfile();

  // Track which items came from stock
  const [stockItems, setStockItems] = useState<Record<string, { productId: string; maxQty: number }>>({});
  const [isCreditSale, setIsCreditSale] = useState(false);
  const [creditDueDate, setCreditDueDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    return d.toISOString().split('T')[0];
  });
  const invoiceRef = useRef<HTMLDivElement>(null);

  const [documentType, setDocumentType] = useState<DocumentType>('facture');
  const [selectedClientId, setSelectedClientId] = useState<string | undefined>();
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  const [clientWebsite, setClientWebsite] = useState('');
  const [clientTVA, setClientTVA] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('unpaid');
  const [currency, setCurrency] = useState<Currency>('USD');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentMethod, setPaymentMethod] = useState('');
  const [advanceAmount, setAdvanceAmount] = useState(0);
  const [note, setNote] = useState(defaultNote);
  const [items, setItems] = useState<InvoiceItem[]>([
    { id: crypto.randomUUID(), designation: '', description: '', priceHT: 0, quantity: 1, sortOrder: 0 },
  ]);
  const [showPreview, setShowPreview] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('default');
  const [saving, setSaving] = useState(false);

  // Subscription options
  const [isSubscription, setIsSubscription] = useState(false);
  const [subscriptionFrequency, setSubscriptionFrequency] = useState<RecurrenceFrequency>('monthly');
  const [serviceName, setServiceName] = useState('');
  const [renewalDate, setRenewalDate] = useState(() => {
    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    return nextMonth.toISOString().split('T')[0];
  });

  // ---- Persistance du brouillon (évite la perte de saisie) ----
  const DRAFT_KEY = location.state?.stockSale ? 'facelect_stock_sale_draft' : 'facelect_create_invoice_draft';
  const [draftLoaded, setDraftLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d.documentType) setDocumentType(d.documentType);
        if (d.selectedClientId) setSelectedClientId(d.selectedClientId);
        if (d.clientName) setClientName(d.clientName);
        if (d.clientEmail) setClientEmail(d.clientEmail);
        if (d.clientPhone) setClientPhone(d.clientPhone);
        if (d.clientAddress) setClientAddress(d.clientAddress);
        if (d.clientWebsite) setClientWebsite(d.clientWebsite);
        if (d.clientTVA) setClientTVA(d.clientTVA);
        if (d.paymentStatus) setPaymentStatus(d.paymentStatus);
        if (d.currency) setCurrency(d.currency);
        if (d.date) setDate(d.date);
        if (d.paymentMethod) setPaymentMethod(d.paymentMethod);
        if (typeof d.advanceAmount === 'number') setAdvanceAmount(d.advanceAmount);
        if (typeof d.note === 'string') setNote(d.note);
        if (Array.isArray(d.items) && d.items.length > 0) setItems(d.items);
        if (d.selectedTemplateId) setSelectedTemplateId(d.selectedTemplateId);
        if (typeof d.isCreditSale === 'boolean') setIsCreditSale(d.isCreditSale);
        if (d.creditDueDate) setCreditDueDate(d.creditDueDate);
        if (typeof d.isSubscription === 'boolean') setIsSubscription(d.isSubscription);
        if (d.subscriptionFrequency) setSubscriptionFrequency(d.subscriptionFrequency);
        if (d.serviceName) setServiceName(d.serviceName);
        if (d.renewalDate) setRenewalDate(d.renewalDate);
      }
    } catch {
      /* brouillon illisible : on l'ignore */
    }
    // Le chargement doit terminer avant que l'effet de sauvegarde puisse écrire.
    setDraftLoaded(true);
  }, []);

  useEffect(() => {
    if (!draftLoaded) return;
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          documentType, selectedClientId, clientName, clientEmail, clientPhone,
          clientAddress, clientWebsite, clientTVA, paymentStatus, currency, date,
          paymentMethod, advanceAmount, note, items, selectedTemplateId, isCreditSale, creditDueDate,
          isSubscription, subscriptionFrequency, serviceName, renewalDate,
        }),
      );
    } catch {
      /* quota dépassé : on ignore */
    }
  }, [
    draftLoaded, documentType, selectedClientId, clientName, clientEmail, clientPhone,
    clientAddress, clientWebsite, clientTVA, paymentStatus, currency, date, paymentMethod,
    advanceAmount, note, items, selectedTemplateId, isCreditSale, creditDueDate, isSubscription,
    subscriptionFrequency, serviceName, renewalDate,
  ]);


  // When a client is selected from the address book
  const handleClientSelect = (client: ClientWithStats | null) => {
    if (client) {
      setSelectedClientId(client.id);
      setClientName(client.name);
      setClientEmail(client.email || '');
      setClientPhone(client.phone || '');
      setClientAddress(client.address || '');
      setClientWebsite(client.website || '');
      setClientTVA(client.taxNumber || '');
    } else {
      setSelectedClientId(undefined);
      setClientName('');
      setClientEmail('');
      setClientPhone('');
      setClientAddress('');
      setClientWebsite('');
      setClientTVA('');
    }
  };

  // Get the selected template
  const selectedTemplate =
    selectedTemplateId === 'default'
      ? null
      : templates.find((t) => t.id === selectedTemplateId) || null;

  // Generate invoice number based on template or simple counting
  const getInvoiceNumber = () => {
    if (selectedTemplate) {
      return getNextInvoiceNumber(selectedTemplate);
    }
    const existingNumbers = invoices
      .map((inv) => parseInt(inv.invoiceNumber.replace(/\D/g, ''), 10))
      .filter((n) => !isNaN(n));
    const maxNum = existingNumbers.length > 0 ? Math.max(...existingNumbers) : 0;
    return String(maxNum + 1).padStart(6, '0');
  };

  const invoiceNumber = getInvoiceNumber();
  const total = items.reduce((sum, item) => sum + (item.priceHT || 0) * (item.quantity || 1), 0);
  const balance = computeInvoiceBalance(total, advanceAmount);
  const effectiveStatus = statusWithAdvance(paymentStatus, total, balance.advance);

  // Check if selected client exists in address book
  const clientExists = selectedClientId ? true : getClientByName(clientName) !== undefined;

  const invoiceData: Partial<Invoice> = {
    documentType,
    clientName,
    clientWebsite,
    clientTVA,
    paymentStatus: effectiveStatus,
    currency,
    date,
    paymentMethod,
    note,
    items,
    total,
    advanceAmount: balance.advance,
    invoiceNumber,
    isCreditSale,
  };

  const addItem = () =>
    setItems([
      ...items,
      {
        id: crypto.randomUUID(),
        designation: '',
        description: '',
        priceHT: 0,
        quantity: 1,
        sortOrder: items.length,
      },
    ]);

  const removeItem = (id: string) =>
    items.length > 1 && setItems(items.filter((i) => i.id !== id));

  const updateItem = (
    id: string,
    field: 'designation' | 'description' | 'priceHT' | 'quantity',
    value: string | number
  ) => {
    setItems(
      items.map((i) =>
        i.id === id
          ? {
              ...i,
              [field]: field === 'priceHT' || field === 'quantity' 
                ? (value === '' ? 0 : Number(value)) 
                : value,
            }
          : i
      )
    );
  };

  useEffect(() => {
    if (!draftLoaded || saleInitialized.current || !location.state?.stockSale) return;
    const product = products.find(p => p.id === location.state?.productId);
    if (location.state?.productId && !product) return;
    saleInitialized.current = true;
    setDocumentType('facture'); setPaymentStatus('paid'); setPaymentMethod('Espèces'); setNote('');
    if (product) {
      const id = crypto.randomUUID();
      setCurrency(product.currency as Currency);
      const quantity = Math.min(product.quantityInStock, Math.max(1, Math.floor(Number(location.state?.quantity) || 1)));
      const unitPrice = typeof location.state?.unitPrice === 'number' ? location.state.unitPrice : product.price;
      setItems([{ id, designation: product.name, description: product.description || '', priceHT: unitPrice, quantity, sortOrder: 0, productId: product.id, unitCost: product.costPrice }]);
      setStockItems({ [id]: { productId: product.id, maxQty: product.quantityInStock } });
    }
  }, [draftLoaded, products, location.state]);

  const handleProductSelect = (product: Product, itemId: string) => {
    setItems(items.map(i =>
      i.id === itemId
        ? { ...i, designation: product.name, description: product.description || '', priceHT: convert(product.price, product.currency as Currency, currency), quantity: 1, productId: product.id, unitCost: product.costPrice == null ? null : convert(product.costPrice, product.currency as Currency, currency) }
        : i
    ));
    setStockItems(prev => ({ ...prev, [itemId]: { productId: product.id, maxQty: product.quantityInStock } }));
  };

  const handleSave = async () => {
    if (!clientName) {
      toast.error('Entrez le nom du client');
      return;
    }
    if (!items.some((i) => i.designation)) {
      toast.error('Ajoutez au moins une désignation');
      return;
    }

    if (saving) return;
    const stockError = validateSaleQuantities(items, products);
    if (stockError) { toast.error(stockError); return; }
    setSaving(true);

    // Auto-add client to address book if not exists
    if (!clientExists && clientName) {
      await createClient({
        name: clientName,
        email: clientEmail || undefined,
        phone: clientPhone || undefined,
        address: clientAddress || undefined,
        website: clientWebsite || undefined,
        taxNumber: clientTVA || undefined,
      });
    }

    const result = await addInvoice({
      documentType,
      clientName,
      clientWebsite,
      clientTVA,
      paymentStatus: effectiveStatus,
      currency,
      date,
      paymentMethod,
      note,
      items: items.map(item => {
        const product = products.find(p => p.id === item.productId);
        return product ? { ...item, unitCost: product.costPrice == null ? null : convert(product.costPrice, product.currency as Currency, currency) } : item;
      }),
      total,
      advanceAmount: balance.advance,
      invoiceNumber,
      templateId: selectedTemplate?.id,
    });

    if (result) {
      if (selectedTemplate) {
        await incrementInvoiceNumber(selectedTemplate.id);
      }

      // Aggregate repeated products before one stock update per product.
      const quantities = new Map<string, number>();
      for (const item of items) {
        const id = item.productId || stockItems[item.id]?.productId;
        if (id && item.quantity > 0) quantities.set(id, (quantities.get(id) || 0) + item.quantity);
      }
      for (const [productId, quantity] of quantities) {
        const product = products.find(p => p.id === productId);
        if (!product) continue;
        const ok = await adjustStock(productId, -quantity);
        if (!ok) { toast.error('Facture enregistrée, sortie de stock à vérifier.'); continue; }
        await logMovement({ productId, movementType: 'exit', quantity,
          previousStock: product.quantityInStock, newStock: product.quantityInStock - quantity,
          referenceType: 'invoice', referenceId: result.id, reason: `Vente - ${documentType} ${invoiceNumber}` });
      }

      // Create debt if credit sale
      if (isCreditSale && paymentStatus === 'unpaid' && balance.remaining > 0) {
        const client = getClientByName(clientName);
        await createDebt({
          clientId: client?.id || selectedClientId,
          clientName,
          invoiceId: result.id,
          totalAmount: total,
          paidAmount: balance.advance,
          remainingAmount: balance.remaining,
          currency,
          dueDate: creditDueDate,
          status: balance.advance > 0 ? 'partial' : 'pending',
          notes: `Vente à crédit - ${documentType} ${invoiceNumber}`,
          notificationSent: false,
        });
      }

      // Create subscription if enabled
      if (isSubscription && serviceName) {
        const nextDueDate = calculateDueDate(date, subscriptionFrequency);
        await createSubscription({
          clientName,
          clientId: selectedClientId,
          serviceName,
          frequency: subscriptionFrequency,
          amount: total,
          currency,
          providerName: '',
          providerCost: 0,
          providerCostFrequency: 'period',
          isOwnService: true,
          startDate: date,
          nextDueDate,
          isActive: true,
          autoRenew: true,
          notes: `Créé depuis le document ${invoiceNumber}`,
        });
      }

      localStorage.removeItem(DRAFT_KEY);
      toast.success('Document enregistré!');
      navigate('/history');
    }

    setSaving(false);
  };

  const handleDownloadPDF = async () => {
    if (!invoiceRef.current) return;
    toast.loading('Génération du PDF...');
    try {
      const pdfBlob = await generateOptimizedPDF(invoiceRef.current, invoiceData, {
        quality: 'high',
        paperFormat: selectedTemplate?.paperFormat || 'A4',
      });
      const url = URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${documentType}_${invoiceNumber}_${clientName || 'client'}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
      toast.dismiss();
      toast.success('PDF téléchargé!');
    } catch (e) {
      toast.dismiss();
      toast.error('Erreur lors de la génération');
    }
  };

  const shareMessage = `Bonjour ${clientName},\n\nDocument N° ${invoiceNumber}\nMontant: ${total.toLocaleString()} ${currency}${balance.advance > 0 ? `\nAvance: ${balance.advance.toLocaleString()} ${currency}\nReste à payer: ${balance.remaining.toLocaleString()} ${currency}` : ''}\n\nConsultez et téléchargez votre document sur FACELECT.\n\nCordialement,\nFACELECT - Facture Électronique`;
  const shareWhatsApp = () =>
    window.open(`https://wa.me/?text=${encodeURIComponent(shareMessage)}`, '_blank');
  const shareEmail = () =>
    window.open(
      `mailto:?subject=Document N° ${invoiceNumber} - FACELECT&body=${encodeURIComponent(shareMessage)}`,
      '_blank'
    );
  const shareTelegram = () =>
    window.open(`https://t.me/share/url?text=${encodeURIComponent(shareMessage)}`, '_blank');
  const shareSMS = () =>
    window.open(`sms:?body=${encodeURIComponent(shareMessage)}`, '_blank');

  const availableTemplates = templates.filter((t) => t.documentType === documentType);

  return (
    <div className="animate-fade-in">
      {/* Fixed Header */}
      <div className="sticky top-0 z-30 bg-background/95 backdrop-blur-sm pb-4 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 pt-0 border-b mb-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pt-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-foreground">Créer un document</h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Remplissez les informations pour générer votre document
            </p>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => setShowPreview(true)}>
              <Eye className="w-4 h-4 mr-2" />
              Aperçu
            </Button>
            <Button onClick={handleSave} className="btn-oredy" disabled={saving}>
              {saving ? 'Enregistrement...' : 'Enregistrer'}
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        {/* Form - Scrollable */}
        <div className="bg-card rounded-xl border shadow-sm p-6 space-y-6 max-h-[calc(100vh-200px)] overflow-auto">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Type de document</Label>
              <Select
                value={documentType}
                onValueChange={(v) => {
                  setDocumentType(v as DocumentType);
                  setSelectedTemplateId('default');
                }}
              >
                <SelectTrigger className="input-oredy">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="facture">Facture</SelectItem>
                  <SelectItem value="proforma">Facture Proforma</SelectItem>
                  <SelectItem value="recu">Reçu</SelectItem>
                  <SelectItem value="devis">Devis</SelectItem>
                  <SelectItem value="bon_commande">Bon de Commande</SelectItem>
                  <SelectItem value="bon_livraison">Bon de Livraison</SelectItem>
                  <SelectItem value="avoir">Avoir (Note de crédit)</SelectItem>
                  <SelectItem value="bon_retour">Bon de Retour</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Modèle</Label>
              <Select value={selectedTemplateId} onValueChange={setSelectedTemplateId}>
                <SelectTrigger className="input-oredy">
                  <SelectValue placeholder="Par défaut" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="default">Par défaut (Oredy)</SelectItem>
                  {availableTemplates.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>N° Document</Label>
              <Input value={invoiceNumber} readOnly className="input-oredy bg-muted" />
            </div>
            <div className="space-y-2">
              <Label>Date</Label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="input-oredy"
              />
            </div>
          </div>

          {/* Client Selection */}
          <div className="space-y-4 p-4 border rounded-lg bg-muted/20">
            <div className="flex items-center gap-2 mb-2">
              <User className="w-4 h-4 text-primary" />
              <Label className="text-base font-semibold">Informations client</Label>
            </div>

            <div className="space-y-2">
              <Label>Sélectionner un client existant</Label>
              <ClientSelector
                clients={clients}
                selectedClientId={selectedClientId}
                onSelect={handleClientSelect}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Nom du client *</Label>
                <Input
                  value={clientName}
                  onChange={(e) => {
                    setClientName(e.target.value);
                    setSelectedClientId(undefined);
                  }}
                  className="input-oredy"
                  placeholder="Nom ou entreprise"
                />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  className="input-oredy"
                  placeholder="email@exemple.com"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Téléphone</Label>
                <Input
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  className="input-oredy"
                  placeholder="+243..."
                />
              </div>
              <div className="space-y-2">
                <Label>Adresse</Label>
                <Input
                  value={clientAddress}
                  onChange={(e) => setClientAddress(e.target.value)}
                  className="input-oredy"
                  placeholder="Adresse complète"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Site web</Label>
                <Input
                  value={clientWebsite}
                  onChange={(e) => setClientWebsite(e.target.value)}
                  className="input-oredy"
                  placeholder="www.exemple.com"
                />
              </div>
              <div className="space-y-2">
                <Label>N° TVA</Label>
                <Input
                  value={clientTVA}
                  onChange={(e) => setClientTVA(e.target.value)}
                  className="input-oredy"
                  placeholder="Optionnel"
                />
              </div>
            </div>

            {!clientExists && clientName && (
              <p className="text-xs text-muted-foreground bg-primary/10 p-2 rounded">
                <EmojiIcon e="ℹ️" /> Ce client sera automatiquement ajouté au carnet d'adresses lors de l'enregistrement.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Devise</Label>
              <Select value={currency} onValueChange={(v) => setCurrency(v as Currency)}>
                <SelectTrigger className="input-oredy">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  {ALL_CURRENCIES.map((c) => (
                    <SelectItem key={c} value={c}>{c} — {CURRENCY_CONFIG[c].symbol}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Statut</Label>
              <Select
                value={paymentStatus}
                onValueChange={(v) => setPaymentStatus(v as PaymentStatus)}
              >
                <SelectTrigger className="input-oredy">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unpaid">À Payer</SelectItem>
                  <SelectItem value="paid">Payé</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {(
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 border rounded-lg bg-muted/20">
              <div className="space-y-2">
                <Label htmlFor="advance-amount">Avance versée par le client</Label>
                <Input
                  id="advance-amount"
                  type="number"
                  min={0}
                  step="0.01"
                  max={total}
                  value={advanceAmount === 0 ? '' : advanceAmount}
                  onChange={(e) => setAdvanceAmount(e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)))}
                  className="input-oredy"
                  placeholder={`0 ${currency}`}
                />
                {balance.exceeded && (
                  <p className="text-xs text-destructive">L'avance ne peut pas dépasser le total ({total.toLocaleString()} {currency}).</p>
                )}
              </div>
              <div className="space-y-2">
                <Label>Reste à payer</Label>
                <div className="h-10 px-3 flex items-center rounded-md border bg-muted font-semibold text-primary break-all">
                  {balance.remaining.toLocaleString()} {currency}
                </div>
                {balance.advance > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {balance.remaining > 0 ? 'Le document sera marqué « Partiel ».' : 'Avance complète : le document sera marqué « Payé ».'}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label>Méthode de paiement</Label>
            <Select value={paymentMethod} onValueChange={setPaymentMethod}>
              <SelectTrigger className="input-oredy">
                <SelectValue placeholder="Sélectionner" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Virement bancaire">Virement bancaire</SelectItem>
                <SelectItem value="Mobile Money">Mobile Money</SelectItem>
                <SelectItem value="Espèces">Espèces</SelectItem>
                <SelectItem value="PayPal">PayPal</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Subscription Options */}
          <SubscriptionOptions
            isSubscription={isSubscription}
            onSubscriptionChange={setIsSubscription}
            frequency={subscriptionFrequency}
            onFrequencyChange={setSubscriptionFrequency}
            serviceName={serviceName}
            onServiceNameChange={setServiceName}
            renewalDate={renewalDate}
            onRenewalDateChange={setRenewalDate}
            documentDate={date}
          />

          {/* Credit Sale Option */}
          {paymentStatus === 'unpaid' && (
            <div className="space-y-3 p-4 border rounded-lg bg-amber-50/50 dark:bg-amber-950/20 border-amber-500/30">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isCreditSale}
                  onChange={(e) => setIsCreditSale(e.target.checked)}
                  className="rounded"
                  id="credit-sale"
                />
                <Label htmlFor="credit-sale" className="text-sm font-medium cursor-pointer">
                  <EmojiIcon e="💳" /> Vente à crédit (enregistrer comme dette)
                </Label>
              </div>
              {isCreditSale && (
                <div className="space-y-2">
                  <Label className="text-sm">Date d'échéance du paiement</Label>
                  <Input
                    type="date"
                    value={creditDueDate}
                    onChange={(e) => setCreditDueDate(e.target.value)}
                    className="input-oredy"
                  />
                </div>
              )}
            </div>
          )}

          {/* Items */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label className="text-lg">Désignations</Label>
              <Button onClick={addItem} size="sm" className="btn-oredy gap-2">
                <Plus className="w-4 h-4" />
                Ajouter
              </Button>
            </div>
            {items.map((item, idx) => (
              <div key={item.id} className="space-y-3 p-4 border rounded-lg bg-muted/30">
                <div className="flex items-center gap-2 mb-1">
                  <ProductSelector products={products} onSelect={(p) => handleProductSelect(p, item.id)} />
                  {stockItems[item.id] && (
                    <span className="text-xs text-muted-foreground bg-primary/10 px-2 py-0.5 rounded">
                      <EmojiIcon e="📦" className="h-3 w-3" /> Stock: {stockItems[item.id].maxQty} dispo
                    </span>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1 space-y-2">
                    <Input
                      value={item.designation}
                      onChange={(e) => updateItem(item.id, 'designation', e.target.value)}
                      placeholder={`Désignation ${idx + 1}`}
                      className="input-facelect"
                    />
                    <Textarea
                      value={item.description || ''}
                      onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                      placeholder="Description détaillée (optionnel)"
                      className="input-facelect min-h-[60px] text-sm"
                    />
                  </div>
                  <div className="flex flex-row sm:flex-col gap-2 items-center sm:items-end">
                    <div className="flex-1 sm:flex-none w-full sm:w-auto">
                      <Label className="text-xs text-muted-foreground sm:hidden mb-1 block">Qté</Label>
                      <Input
                        type="number"
                        value={item.quantity === 0 ? '' : item.quantity}
                        onChange={(e) => updateItem(item.id, 'quantity', e.target.value)}
                        placeholder="Qté"
                        className="input-facelect w-full sm:w-20 text-center"
                        min={1}
                        max={stockItems[item.id]?.maxQty}
                      />
                    </div>
                    <div className="flex-1 sm:flex-none w-full sm:w-auto">
                      <Label className="text-xs text-muted-foreground sm:hidden mb-1 block">Prix</Label>
                      <Input
                        type="number"
                        value={item.priceHT === 0 ? '' : item.priceHT}
                        onChange={(e) => updateItem(item.id, 'priceHT', e.target.value)}
                        placeholder="Prix"
                        className="input-facelect w-full sm:w-28"
                      />
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeItem(item.id)}
                      disabled={items.length === 1}
                      className="text-destructive shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
                <div className="text-right text-sm text-muted-foreground pt-2 border-t border-border/50">
                  <span>Sous-total:</span> {((item.priceHT || 0) * (item.quantity || 1)).toLocaleString()}{' '}
                  {currency}
                </div>
              </div>
            ))}
            <div className="flex justify-end pt-4 border-t">
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Total</p>
                <p className="text-2xl font-bold text-primary">
                  {total.toLocaleString()} {currency}
                </p>
                {balance.advance > 0 && (
                  <div className="mt-2 text-sm space-y-0.5">
                    <p className="text-muted-foreground">Avance : − {balance.advance.toLocaleString()} {currency}</p>
                    <p className="font-semibold">Reste à payer : {balance.remaining.toLocaleString()} {currency}</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Note</Label>
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="input-oredy min-h-[80px]"
            />
          </div>
        </div>

        {/* Actions Panel - Fixed */}
        <div className="space-y-6 lg:sticky lg:top-[140px] lg:self-start">
          <div className="bg-card rounded-xl border shadow-sm p-6 space-y-4">
            <h3 className="font-semibold text-lg">Actions</h3>
            <Button onClick={handleDownloadPDF} className="w-full btn-oredy gap-2 py-6">
              <Download className="w-5 h-5" />
              Télécharger en PDF
            </Button>
            <div className="pt-4 border-t">
              <p className="text-sm text-muted-foreground mb-3">Partager via</p>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant="outline"
                  onClick={shareWhatsApp}
                  className="gap-2 py-5 border-green-500/30 text-green-600 hover:bg-green-50 dark:hover:bg-green-950"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp
                </Button>
                <Button
                  variant="outline"
                  onClick={shareEmail}
                  className="gap-2 py-5 border-blue-500/30 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950"
                >
                  <Mail className="w-4 h-4" />
                  Email
                </Button>
                <Button
                  variant="outline"
                  onClick={shareTelegram}
                  className="gap-2 py-5 border-sky-500/30 text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950"
                >
                  <Send className="w-4 h-4" />
                  Telegram
                </Button>
                <Button
                  variant="outline"
                  onClick={shareSMS}
                  className="gap-2 py-5 border-purple-500/30 text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-950"
                >
                  <Phone className="w-4 h-4" />
                  SMS
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Preview Dialog */}
      <PreviewDialog
        open={showPreview}
        onOpenChange={setShowPreview}
        invoice={invoiceData}
        template={selectedTemplate}
        onDownload={handleDownloadPDF}
        companyProfile={companyProfile}
      />

      {/* Hidden PDF render */}
      <div className="fixed left-[-9999px] top-0">
        <div ref={invoiceRef}>
          <InvoicePreview invoice={invoiceData} template={selectedTemplate} companyProfile={companyProfile} />
        </div>
      </div>
    </div>
  );
}
