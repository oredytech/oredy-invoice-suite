import { EmojiIcon } from '@/components/common/EmojiIcon';
import { useRef, useState } from 'react';
import { monthlySubscriptionFinancials, subscriptionPeriodFinancials } from '@/lib/moneyTotals';
import { useCurrencyConverter } from '@/hooks/useCurrencyConverter';
import { useGlobalCurrency } from '@/hooks/useGlobalCurrency';
import {
  RefreshCw, Plus, Trash2, Play, Pause, Mail, Eye, Users,
  CalendarClock, ChevronDown, ChevronUp, Send, Pencil, MessageCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Checkbox } from '@/components/ui/checkbox';
import { useOfflineInvoices } from '@/hooks/useOfflineInvoices';
import { cashRenewal, whatsappReminderUrl } from '@/lib/subscriptionPayments';
import { renewalMessage, serviceTitle } from '../../supabase/functions/_shared/subscriptionReminderRules';
import { useSubscriptions, calculateDueDate, countPeriods, periodLabel, Subscription } from '@/hooks/useSubscriptions';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { createPaymentRequest, buildPaymentUrl } from '@/lib/shwary';
import { useSubscriptionServices, SubscriptionService } from '@/hooks/useSubscriptionServices';
import { useClients } from '@/hooks/useClients';
import { useOfflineProfile } from '@/hooks/useOfflineProfile';
import { RecurrenceFrequency, ALL_CURRENCIES, CURRENCY_CONFIG, Currency } from '@/types/invoice';
import { ClientSelector } from '@/components/invoice/ClientSelector';
import { ServicesCatalog } from '@/components/subscriptions/ServicesCatalog';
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
import {
  Collapsible, CollapsibleContent, CollapsibleTrigger,
} from '@/components/ui/collapsible';

const FREQ_LABELS: Record<RecurrenceFrequency, string> = {
  weekly: 'Hebdomadaire',
  monthly: 'Mensuel',
  quarterly: 'Trimestriel',
  yearly: 'Annuel',
};

export default function Subscriptions() {
  const {
    subscriptions, loading, createSubscription, deleteSubscription, toggleActive,
    getUniqueServices, updateSubscription, renameService,
  } = useSubscriptions();
  const { services: catalogServices, createService } = useSubscriptionServices();
  const { clients } = useClients();
  const { profile } = useOfflineProfile();
  const { user, isOnline } = useOfflineAuth();

  const [showDialog, setShowDialog] = useState(false);
  const [expandedService, setExpandedService] = useState<string | null>(null);
  const [showEmailDialog, setShowEmailDialog] = useState(false);
  const [emailTarget, setEmailTarget] = useState<Subscription | null>(null);
  const [emailMessage, setEmailMessage] = useState('');

  const { invoices, addInvoice } = useOfflineInvoices();
  const { convert } = useCurrencyConverter();
  const { primaryCurrency } = useGlobalCurrency();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [reminderChannel, setReminderChannel] = useState<'email' | 'whatsapp'>('email');
  const [paymentTarget, setPaymentTarget] = useState<Subscription | null>(null);
  const [cashConfirmed, setCashConfirmed] = useState(false);
  const paymentLock = useRef(false);

  // Form state
  const [clientName, setClientName] = useState('');
  const [clientId, setClientId] = useState<string | undefined>();
  const [serviceName, setServiceName] = useState('');
  const [serviceInstance, setServiceInstance] = useState('');
  const [frequency, setFrequency] = useState<RecurrenceFrequency>('monthly');
  const [amount, setAmount] = useState(0);
  const [currency, setCurrency] = useState('USD');
  const [providerName, setProviderName] = useState('');
  const [providerCost, setProviderCost] = useState(0);
  const [providerCostFrequency, setProviderCostFrequency] = useState<'period' | 'monthly'>('period');
  const [isOwnService, setIsOwnService] = useState(false);
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState(calculateDueDate(new Date().toISOString().split('T')[0], 'monthly'));
  const [notes, setNotes] = useState('');


  const companyName = profile?.companyName || 'Notre entreprise';
  const billedPeriods = Math.max(1, countPeriods(startDate, dueDate, frequency));
  const formFinancials = subscriptionPeriodFinancials({
    isActive: true, amount, currency, frequency, providerCost, providerCostFrequency, isOwnService,
  }, billedPeriods);

  const handleCreate = async () => {
    if (!clientName.trim() || !serviceName.trim() || amount <= 0 || !startDate || !dueDate) {
      toast.error('Remplissez les champs obligatoires');
      return;
    }

    if (!isOwnService && !providerName.trim()) {
      toast.error('Indiquez le fournisseur ou cochez « Je fournis moi-même ce service »');
      return;
    }
    if (!Number.isFinite(providerCost) || providerCost < 0) {
      toast.error('Le coût fournisseur doit être un montant positif ou zéro');
      return;
    }

    if (saving) return;
    setSaving(true);
    try {
    // Auto-add new service to catalog if it doesn't exist
    const existsInCatalog = catalogServices.some(
      s => s.name.toLowerCase().trim() === serviceName.toLowerCase().trim()
    );
    if (!existsInCatalog) {
      await createService({
        name: serviceName,
        description: '',
        defaultPrice: amount,
        defaultCurrency: currency,
        defaultFrequency: frequency,
      });
    }

    const nextDueDate = dueDate || calculateDueDate(startDate, frequency);

    const data = {
      clientName,
      clientId,
      serviceName,
      serviceInstance: serviceInstance.trim(),
      frequency,
      amount,
      currency,
      providerName: isOwnService ? '' : providerName.trim(),
      providerCost: isOwnService ? 0 : providerCost,
      providerCostFrequency,
      isOwnService,
      startDate,
      nextDueDate,
      isActive: true,
      autoRenew: true,
      notes,
    };
    const saved = editingId
      ? await updateSubscription(editingId, { ...data, clientId: clientId || '' })
      : await createSubscription(data);
    if (saved) {
      setShowDialog(false);
      resetForm();
      if (editingId) toast.success('Abonnement modifié');
    }
    } finally { setSaving(false); }
  };

  const resetForm = () => {
    setEditingId(null);
    setClientName('');
    setClientId(undefined);
    setServiceName('');
    setServiceInstance('');
    setFrequency('monthly');
    setAmount(0);
    setCurrency('USD');
    setProviderName('');
    setProviderCost(0);
    setProviderCostFrequency('period');
    setIsOwnService(false);
    setStartDate(new Date().toISOString().split('T')[0]);
    setDueDate(calculateDueDate(new Date().toISOString().split('T')[0], 'monthly'));
    setNotes('');
  };

  const openEdit = (sub: Subscription) => {
    setEditingId(sub.id);
    setClientName(sub.clientName); setClientId(sub.clientId);
    setServiceName(sub.serviceName); setFrequency(sub.frequency);
    setServiceInstance(sub.serviceInstance || '');
    setAmount(sub.amount); setCurrency(sub.currency);
    setProviderName(sub.providerName || ''); setProviderCost(sub.providerCost || 0);
    setProviderCostFrequency(sub.providerCostFrequency || 'period'); setIsOwnService(sub.isOwnService || false);
    setStartDate(sub.startDate); setDueDate(sub.nextDueDate); setNotes(sub.notes || '');
    setShowDialog(true);
  };

  const recordCash = async () => {
    if (!paymentTarget || !cashConfirmed || paymentLock.current) return;
    paymentLock.current = true; setSaving(true);
    try {
      const sub = paymentTarget;
      const renewal = cashRenewal(sub, new Date().toISOString());
      const periodKey = `Abonnement ${sub.id} — échéance ${sub.nextDueDate}`;
      const existing = invoices.find(i => i.note === periodKey && i.paymentStatus === 'paid');
      const currencyCode = ALL_CURRENCIES.find(c => c === sub.currency);
      if (!currencyCode) throw new Error('Devise invalide');
      const maxNumber = Math.max(0, ...invoices.map(i => Number(i.invoiceNumber.replace(/\D/g, '')) || 0));
      const invoice = existing || await addInvoice({
        documentType: 'facture', invoiceNumber: String(maxNumber + 1).padStart(6, '0'),
        clientName: sub.clientName, currency: currencyCode,
        paymentStatus: 'paid', date: new Date().toISOString().split('T')[0],
        paymentMethod: 'Espèces', note: periodKey, total: sub.amount,
        items: [{ id: crypto.randomUUID(), designation: serviceTitle(sub.serviceName, sub.serviceInstance),
          description: `Renouvellement du ${sub.nextDueDate}`, priceHT: sub.amount, quantity: 1, sortOrder: 0 }],
      });
      if (!invoice) return;
      if (await updateSubscription(sub.id, renewal)) {
        toast.success('Paiement en espèces enregistré et abonnement renouvelé');
        setPaymentTarget(null); setCashConfirmed(false);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erreur lors du paiement');
    } finally { paymentLock.current = false; setSaving(false); }
  };

  const openEmailDialog = async (sub: Subscription, channel: 'email' | 'whatsapp' = 'email') => {
    setReminderChannel(channel);
    setEmailTarget(sub);
    const freqLabel = FREQ_LABELS[sub.frequency].toLowerCase();

    let payLink = '';
    if (user?.id && isOnline && !user.isOffline && sub.amount > 0) {
      const pr = await createPaymentRequest({
        userId: user.id,
        amount: sub.amount,
        currency: sub.currency,
        reference: `ABO-${sub.serviceName}`,
        description: `Renouvellement ${freqLabel} — ${serviceTitle(sub.serviceName, sub.serviceInstance)}`,
        recipientName: companyName,
      });
      if (pr) payLink = buildPaymentUrl(pr.public_token || pr.id);
    }

    setEmailMessage(
      renewalMessage({ company: companyName, service: sub.serviceName, instance: sub.serviceInstance, frequency: sub.frequency, due: sub.nextDueDate, amount: sub.amount, currency: sub.currency, paymentUrl: payLink || '(lien de paiement indisponible — reconnectez-vous à Internet)', contacts: [profile?.companyPhone || '', profile?.companyEmail || '', profile?.companyWebsite || '', profile?.companyAddress || '', profile?.rccm ? `RCCM : ${profile.rccm}` : '', profile?.idNat ? `ID NAT : ${profile.idNat}` : '', profile?.taxNumber ? `N° fiscal : ${profile.taxNumber}` : ''].filter(Boolean) })
    );
    setShowEmailDialog(true);
  };

  const sendEmail = () => {
    if (!emailTarget) return;
    const clientObj = clients.find(c => c.id === emailTarget.clientId) || clients.find(c => c.name.toLowerCase() === emailTarget.clientName.toLowerCase());
    const email = clientObj?.email;
    if (reminderChannel === 'whatsapp') {
      window.open(whatsappReminderUrl(clientObj?.phone, emailMessage), '_blank', 'noopener,noreferrer');
      setShowEmailDialog(false);
      return;
    }
    if (email) {
      window.open(`mailto:${email}?subject=Renouvellement - ${emailTarget.serviceName}&body=${encodeURIComponent(emailMessage)}`, '_blank');
      toast.success('Email ouvert dans votre client mail');
    } else {
      toast.error('Aucun email trouvé pour ce client');
    }
    setShowEmailDialog(false);
  };

  const services = getUniqueServices();
  const monthlyFinancials = monthlySubscriptionFinancials(
    subscriptions,
    (value, sourceCurrency) => convert(value, sourceCurrency as any, primaryCurrency as any),
  );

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
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">Abonnements</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Gérez vos services et abonnements récurrents
          </p>
        </div>
        <Button onClick={() => { resetForm(); setShowDialog(true); }} className="gap-2 bg-gradient-to-r from-primary to-secondary text-white">
          <Plus className="w-4 h-4" />
          Nouvel abonnement
        </Button>
      </div>

      {/* Services Catalog */}
      <ServicesCatalog onRenamed={renameService} />

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-0 shadow-md">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Services</p>
            <p className="text-2xl font-bold">{catalogServices.length}</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-secondary/10 to-secondary/5 border-0 shadow-md">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Abonnés actifs</p>
            <p className="text-2xl font-bold">{subscriptions.filter(s => s.isActive).length}</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-green-500/10 to-green-500/5 border-0 shadow-md">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Revenus mensuels</p>
            <p className="text-2xl font-bold">
              {monthlyFinancials.revenue.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} {primaryCurrency}
            </p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-orange-500/10 to-orange-500/5 border-0 shadow-md">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Achats fournisseurs / mois</p>
            <p className="text-2xl font-bold break-all">
              {monthlyFinancials.providerCost.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} {primaryCurrency}
            </p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-emerald-500/10 to-emerald-500/5 border-0 shadow-md">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Bénéfice net / mois</p>
            <p className="text-2xl font-bold break-all">
              {monthlyFinancials.profit.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} {primaryCurrency}
            </p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-amber-500/10 to-amber-500/5 border-0 shadow-md">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">À renouveler</p>
            <p className="text-2xl font-bold">
              {subscriptions.filter(s => {
                const today = new Date().toISOString().split('T')[0];
                const sevenDaysLater = new Date();
                sevenDaysLater.setDate(sevenDaysLater.getDate() + 7);
                return s.isActive && s.nextDueDate <= sevenDaysLater.toISOString().split('T')[0];
              }).length}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Services list */}
      {services.length > 0 ? (
        <div className="space-y-4">
          {services.map(service => {
            const serviceSubscriptions = subscriptions.filter(
              s => s.serviceName.trim().toLowerCase() === service.name.trim().toLowerCase()
            );
            const isExpanded = expandedService === service.name;

            return (
              <Card key={service.name} className="overflow-hidden border-0 shadow-md">
                <Collapsible open={isExpanded} onOpenChange={() => setExpandedService(isExpanded ? null : service.name)}>
                  <CollapsibleTrigger className="w-full">
                    <CardHeader className="flex flex-row items-center justify-between cursor-pointer hover:bg-muted/30 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white">
                          <RefreshCw className="w-5 h-5" />
                        </div>
                        <div className="text-left">
                          <CardTitle className="text-base">{service.name}</CardTitle>
                          <p className="text-sm text-muted-foreground">
                            {service.subscriberCount} abonné{service.subscriberCount > 1 ? 's' : ''} actif{service.subscriberCount > 1 ? 's' : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge variant="secondary" className="gap-1">
                          <Users className="w-3 h-3" />
                          {serviceSubscriptions.length}
                        </Badge>
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </div>
                    </CardHeader>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <CardContent className="pt-0 space-y-3">
                      {serviceSubscriptions.map(sub => {
                        const daysUntilDue = Math.ceil(
                          (new Date(sub.nextDueDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
                        );
                        const isOverdue = daysUntilDue < 0;
                        const isDueSoon = daysUntilDue >= 0 && daysUntilDue <= 7;
                        const financials = subscriptionPeriodFinancials(sub);

                        return (
                          <div
                            key={sub.id}
                            className="p-4 rounded-xl bg-gradient-to-r from-muted/30 to-muted/10 border"
                          >
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                              <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold">{sub.clientName}</span>
                                  <Badge variant={sub.isActive ? 'default' : 'secondary'} className="text-xs">
                                    {sub.isActive ? 'Actif' : 'Pausé'}
                                  </Badge>
                                  {isOverdue && (
                                    <Badge variant="destructive" className="text-xs">En retard</Badge>
                                  )}
                                  {isDueSoon && !isOverdue && (
                                    <Badge className="text-xs bg-amber-500 text-white border-0">Bientôt</Badge>
                                  )}
                                </div>
                                <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                                  {sub.serviceInstance && <span className="w-full break-words font-medium text-foreground">{serviceTitle(sub.serviceName, sub.serviceInstance)}</span>}
                                  <span>Début: {new Date(sub.startDate).toLocaleDateString('fr-FR')}</span>
                                  <span>Échéance: {new Date(sub.nextDueDate).toLocaleDateString('fr-FR')}</span>
                                  <span>{FREQ_LABELS[sub.frequency]}</span>
                                  <span className="font-medium text-foreground">{sub.amount.toLocaleString()} {sub.currency}</span>
                                  <span>Renouvellements: {sub.generatedCount}</span>
                                  <span className="w-full">
                                    {sub.isOwnService
                                      ? 'Fournisseur : vous-même'
                                      : `Fournisseur : ${sub.providerName || 'Non renseigné'}`}
                                  </span>
                                  <span>Coût d’achat : {financials.providerCost.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} {sub.currency} / {FREQ_LABELS[sub.frequency].toLowerCase()}</span>
                                  <span className={financials.profit >= 0 ? 'font-semibold text-green-600' : 'font-semibold text-destructive'}>
                                    {financials.profit >= 0 ? 'Bénéfice' : 'Perte'} : {financials.profit.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} {sub.currency} / {FREQ_LABELS[sub.frequency].toLowerCase()}
                                  </span>
                                </div>
                              </div>
                              <div className="flex gap-2 flex-wrap">
                                <Button variant="outline" size="icon" aria-label={`Modifier ${sub.clientName}`} title="Modifier l'abonnement" onClick={() => openEdit(sub)}>
                                  <Pencil className="w-4 h-4" />
                                </Button>
                                <div className="flex items-center gap-2">
                                  <Checkbox id={`cash-${sub.id}`} checked={false} disabled={saving} onCheckedChange={() => { setPaymentTarget(sub); setCashConfirmed(false); }} />
                                  <Label htmlFor={`cash-${sub.id}`}>Payé en espèces</Label>
                                </div>
                                <Button variant="outline" size="icon" aria-label={`Rappel WhatsApp pour ${sub.clientName}`} title="Partager le rappel sur WhatsApp" onClick={() => openEmailDialog(sub, 'whatsapp')}>
                                  <MessageCircle className="w-4 h-4" />
                                </Button>
                                <Button variant="outline" size="sm" aria-label={`Rappel email pour ${sub.clientName}`} onClick={() => openEmailDialog(sub)} className="gap-1">
                                  <Mail className="w-3 h-3" />
                                  <span className="hidden sm:inline">Email</span>
                                </Button>
                                <Button variant="outline" size="sm" onClick={() => toggleActive(sub.id)} className="gap-1">
                                  {sub.isActive ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                                  <span className="hidden sm:inline">{sub.isActive ? 'Pause' : 'Activer'}</span>
                                </Button>
                                <Button variant="ghost" size="icon" aria-label={`Supprimer l'abonnement de ${sub.clientName}`} onClick={() => deleteSubscription(sub.id)} className="text-destructive h-8 w-8">
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </CardContent>
                  </CollapsibleContent>
                </Collapsible>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="text-center py-12 border-0 shadow-md">
          <CardContent>
            <RefreshCw className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
            <p className="text-muted-foreground mb-4">Aucun abonnement enregistré</p>
            <Button onClick={() => { resetForm(); setShowDialog(true); }} variant="outline" className="gap-2">
              <Plus className="w-4 h-4" />
              Créer un abonnement
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Create Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarClock className="w-5 h-5 text-primary" />
              {editingId ? 'Modifier l’abonnement' : 'Nouvel abonnement'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Client *</Label>
              <ClientSelector
                clients={clients}
                selectedClientId={clientId}
                onSelect={(c) => {
                  if (c) {
                    setClientId(c.id);
                    setClientName(c.name);
                  } else {
                    setClientId(undefined);
                    setClientName('');
                  }
                }}
              />
              {!clientId && (
                <Input
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Ou saisir le nom du client"
                />
              )}
            </div>

            <div className="space-y-2">
              <Label>Service *</Label>
              <Select
                value={serviceName}
                onValueChange={(v) => {
                  if (v === '__new__') {
                    setServiceName('');
                    return;
                  }
                  setServiceName(v);
                  const svc = catalogServices.find(s => s.name === v);
                  if (svc) {
                    setAmount(svc.defaultPrice);
                    setCurrency(svc.defaultCurrency);
                    setFrequency(svc.defaultFrequency as RecurrenceFrequency);
                    setDueDate(calculateDueDate(startDate, svc.defaultFrequency as RecurrenceFrequency));
                  }
                }}
              >
                <SelectTrigger><SelectValue placeholder="Sélectionner un service..." /></SelectTrigger>
                <SelectContent>
                  {catalogServices.map(s => (
                    <SelectItem key={s.id} value={s.name}>{s.name} — {s.defaultPrice} {s.defaultCurrency}</SelectItem>
                  ))}
                  <SelectItem value="__new__" className="text-primary font-medium">
                    + Ajouter un nouveau service
                  </SelectItem>
                </SelectContent>
              </Select>
              {(!serviceName || serviceName === '') && (
                <Input
                  value={serviceName}
                  onChange={(e) => setServiceName(e.target.value)}
                  placeholder="Nom du nouveau service..."
                  className="mt-2"
                />
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="service-instance">Nom du service</Label>
              <Input id="service-instance" value={serviceInstance} onChange={e => setServiceInstance(e.target.value)} placeholder="Ex. mishapivoice.tv" maxLength={255} />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Fréquence</Label>
                <Select value={frequency} onValueChange={(v) => { setFrequency(v as RecurrenceFrequency); setDueDate(calculateDueDate(startDate, v as RecurrenceFrequency)); }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(FREQ_LABELS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Date de début</Label>
                <Input type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); setDueDate(calculateDueDate(e.target.value, frequency)); }} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="subscription-amount">Montant</Label>
                <Input id="subscription-amount" type="number" value={amount || ''} onChange={(e) => setAmount(Number(e.target.value))} placeholder="0" />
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
            </div>

            <div className="space-y-4 rounded-lg border bg-muted/20 p-4">
              <div className="flex items-start gap-3">
                <Checkbox
                  id="own-service"
                  checked={isOwnService}
                  onCheckedChange={(checked) => setIsOwnService(checked === true)}
                />
                <div>
                  <Label htmlFor="own-service">Je fournis moi-même ce service</Label>
                  <p className="text-xs text-muted-foreground">Aucun achat fournisseur externe ne sera déduit.</p>
                </div>
              </div>
              {!isOwnService && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="provider-name">Fournisseur du service *</Label>
                    <Input id="provider-name" value={providerName} onChange={e => setProviderName(e.target.value)} placeholder="Ex. LWS" maxLength={255} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="provider-cost">Prix d’achat fournisseur ({currency})</Label>
                      <Input id="provider-cost" type="number" min="0" step="0.01" value={providerCost || ''} onChange={e => setProviderCost(Number(e.target.value))} placeholder="0" />
                    </div>
                    <div className="space-y-2">
                      <Label>Période du coût</Label>
                      <Select value={providerCostFrequency} onValueChange={value => setProviderCostFrequency(value as 'period' | 'monthly')}>
                        <SelectTrigger id="provider-cost-frequency"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="period">Par période facturée</SelectItem>
                          <SelectItem value="monthly">Par mois</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              )}
              <div className="rounded-md bg-background p-3 text-sm">
                <p>Vente : <strong>{formFinancials.revenue.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} {currency}</strong></p>
                <p>Achat fournisseur : <strong>{formFinancials.providerCost.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} {currency}</strong></p>
                <p className={formFinancials.profit >= 0 ? 'font-semibold text-green-600' : 'font-semibold text-destructive'}>
                  {formFinancials.profit >= 0 ? 'Bénéfice restant' : 'Perte'} : {formFinancials.profit.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} {currency}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Date d'échéance</Label>
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              <p className="text-xs text-muted-foreground">
                Calculée automatiquement, modifiable si l'échéance réelle est différente.
              </p>
            </div>

            <div className="p-3 rounded-lg bg-muted/50 text-sm space-y-1">
              <p className="text-muted-foreground">
                <EmojiIcon e="📅" /> Échéance :{' '}
                <strong>{dueDate ? new Date(dueDate).toLocaleDateString('fr-FR') : '—'}</strong>
              </p>
              <p className="text-muted-foreground">
                <EmojiIcon e="⏱️" /> Durée comptée :{' '}
                <strong>
                  {countPeriods(startDate, dueDate, frequency) > 0
                    ? periodLabel(frequency, countPeriods(startDate, dueDate, frequency))
                    : '—'}
                </strong>{' '}
                (toute période entamée est comptée entièrement)
              </p>
              <p className="text-muted-foreground">
                <EmojiIcon e="💰" /> Total sur la période :{' '}
                <strong>
                  {formFinancials.revenue.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} {currency}
                </strong>
              </p>
            </div>

            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes..." rows={2} />
            </div>

            <div className="flex justify-end gap-3 pt-4">
              <Button variant="outline" onClick={() => setShowDialog(false)}>Annuler</Button>
              <Button onClick={handleCreate} disabled={saving} className="btn-facelect">{saving ? 'Enregistrement...' : editingId ? 'Enregistrer' : 'Créer'}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(paymentTarget)} onOpenChange={(open) => { if (!saving && !open) setPaymentTarget(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Paiement en espèces</DialogTitle></DialogHeader>
          <p>{paymentTarget?.clientName} — {paymentTarget?.serviceName}</p>
          <p className="font-semibold">{paymentTarget?.amount.toLocaleString()} {paymentTarget?.currency}</p>
          <p className="text-sm text-muted-foreground">Échéance réglée : {paymentTarget?.nextDueDate}. Une facture payée sera enregistrée et l’échéance avancera d’une période.</p>
          <div className="flex items-center gap-3">
            <Checkbox id="confirm-cash" checked={cashConfirmed} disabled={saving} onCheckedChange={value => setCashConfirmed(value === true)} />
            <Label htmlFor="confirm-cash">Je confirme avoir reçu le paiement en espèces</Label>
          </div>
          <Button disabled={!cashConfirmed || saving} onClick={recordCash}>{saving ? 'Enregistrement...' : 'Confirmer le paiement'}</Button>
        </DialogContent>
      </Dialog>

      {/* Email Dialog */}
      <Dialog open={showEmailDialog} onOpenChange={setShowEmailDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="w-5 h-5 text-primary" />
              Rappel {reminderChannel === 'whatsapp' ? 'WhatsApp' : 'email'} - {emailTarget?.clientName}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Textarea value={emailMessage} onChange={(e) => setEmailMessage(e.target.value)} rows={10} />
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setShowEmailDialog(false)}>Annuler</Button>
              <Button onClick={sendEmail} className="gap-2 bg-gradient-to-r from-primary to-secondary text-white">
                <Send className="w-4 h-4" />
                Envoyer
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
