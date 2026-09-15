import { useState } from 'react';
import { useClients } from '@/hooks/useClients';
import { useSubscriptions, calculateDueDate, Subscription } from '@/hooks/useSubscriptions';
import { RecurrenceFrequency, ALL_CURRENCIES, CURRENCY_CONFIG } from '@/types/invoice';
import { ClientWithStats } from '@/types/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Users, Plus, Search, Mail, Phone, MapPin, Globe, FileText, DollarSign,
  Edit, Trash2, Building, AlertCircle, RefreshCw, CalendarClock,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface ClientFormData {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  country: string;
  postalCode: string;
  taxNumber: string;
  website: string;
  notes: string;
}

const emptyFormData: ClientFormData = {
  name: '', email: '', phone: '', address: '', city: '',
  country: '', postalCode: '', taxNumber: '', website: '', notes: '',
};

export default function ClientsManager() {
  const { clients, loading, createClient, updateClient, deleteClient } = useClients();
  const { getSubscriptionsForClient, createSubscription, updateSubscription, deleteSubscription, subscriptions } = useSubscriptions();
  const [searchQuery, setSearchQuery] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState<ClientWithStats | null>(null);
  const [formData, setFormData] = useState<ClientFormData>(emptyFormData);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Subscription form state for client edit
  const [showSubForm, setShowSubForm] = useState(false);
  const [subServiceName, setSubServiceName] = useState('');
  const [subFrequency, setSubFrequency] = useState<RecurrenceFrequency>('monthly');
  const [subAmount, setSubAmount] = useState(0);
  const [subCurrency, setSubCurrency] = useState('USD');
  const [subStartDate, setSubStartDate] = useState(new Date().toISOString().split('T')[0]);

  const FREQ_LABELS: Record<RecurrenceFrequency, string> = {
    weekly: 'Hebdomadaire', monthly: 'Mensuel', quarterly: 'Trimestriel', yearly: 'Annuel',
  };

  const filteredClients = clients.filter(client =>
    client.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    client.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    client.phone?.includes(searchQuery)
  );

  const handleOpenDialog = (client?: ClientWithStats) => {
    if (client) {
      setSelectedClient(client);
      setFormData({
        name: client.name, email: client.email || '', phone: client.phone || '',
        address: client.address || '', city: client.city || '', country: client.country || '',
        postalCode: client.postalCode || '', taxNumber: client.taxNumber || '',
        website: client.website || '', notes: client.notes || '',
      });
    } else {
      setSelectedClient(null);
      setFormData(emptyFormData);
    }
    setIsDialogOpen(true);
  };

  const handleSubmit = async () => {
    if (!formData.name.trim()) return;
    setIsSubmitting(true);
    try {
      if (selectedClient) {
        await updateClient(selectedClient.id, formData);
      } else {
        await createClient(formData);
      }
      setIsDialogOpen(false);
      setFormData(emptyFormData);
      setSelectedClient(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Êtes-vous sûr de vouloir supprimer ce client ?')) {
      await deleteClient(id);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Rechercher un client..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-10" />
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => handleOpenDialog()} className="gap-2 bg-gradient-to-r from-primary to-secondary text-white">
              <Plus className="w-4 h-4" />
              Nouveau client
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Users className="w-5 h-5 text-primary" />
                {selectedClient ? 'Modifier le client' : 'Nouveau client'}
              </DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="name">Nom / Entreprise *</Label>
                <Input id="name" value={formData.name} onChange={(e) => setFormData(f => ({ ...f, name: e.target.value }))} placeholder="Nom du client ou entreprise" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" value={formData.email} onChange={(e) => setFormData(f => ({ ...f, email: e.target.value }))} placeholder="email@exemple.com" />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="phone">Téléphone</Label>
                  <Input id="phone" value={formData.phone} onChange={(e) => setFormData(f => ({ ...f, phone: e.target.value }))} placeholder="+243 ..." />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="address">Adresse</Label>
                <Input id="address" value={formData.address} onChange={(e) => setFormData(f => ({ ...f, address: e.target.value }))} placeholder="Rue, numéro..." />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="city">Ville</Label>
                  <Input id="city" value={formData.city} onChange={(e) => setFormData(f => ({ ...f, city: e.target.value }))} placeholder="Kinshasa" />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="country">Pays</Label>
                  <Input id="country" value={formData.country} onChange={(e) => setFormData(f => ({ ...f, country: e.target.value }))} placeholder="RDC" />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="postalCode">Code postal</Label>
                  <Input id="postalCode" value={formData.postalCode} onChange={(e) => setFormData(f => ({ ...f, postalCode: e.target.value }))} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="taxNumber">N° TVA / RCCM</Label>
                  <Input id="taxNumber" value={formData.taxNumber} onChange={(e) => setFormData(f => ({ ...f, taxNumber: e.target.value }))} placeholder="Numéro fiscal" />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="website">Site web</Label>
                  <Input id="website" value={formData.website} onChange={(e) => setFormData(f => ({ ...f, website: e.target.value }))} placeholder="https://..." />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea id="notes" value={formData.notes} onChange={(e) => setFormData(f => ({ ...f, notes: e.target.value }))} placeholder="Notes sur le client..." rows={3} />
              </div>

              {/* Subscription management for this client */}
              {selectedClient && (
                <div className="space-y-3 pt-4 border-t">
                  <div className="flex items-center justify-between">
                    <Label className="flex items-center gap-2 text-base font-semibold">
                      <RefreshCw className="w-4 h-4 text-primary" />
                      Abonnements récurrents
                    </Label>
                    <Button variant="outline" size="sm" onClick={() => setShowSubForm(!showSubForm)} className="gap-1">
                      <Plus className="w-3 h-3" />
                      Ajouter
                    </Button>
                  </div>

                  {/* Existing subscriptions */}
                  {getSubscriptionsForClient(selectedClient.name).map(sub => (
                    <div key={sub.id} className="p-3 rounded-lg bg-muted/30 border text-sm space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-medium">{sub.serviceName}</span>
                        <div className="flex items-center gap-2">
                          <Badge variant={sub.isActive ? 'default' : 'secondary'} className="text-[10px]">
                            {sub.isActive ? 'Actif' : 'Pausé'}
                          </Badge>
                          <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => deleteSubscription(sub.id)}>
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                        <span>{FREQ_LABELS[sub.frequency]}</span>
                        <span>{sub.amount.toLocaleString()} {sub.currency}</span>
                        <span className="flex items-center gap-1">
                          <CalendarClock className="w-3 h-3" />
                          Échéance: {new Date(sub.nextDueDate).toLocaleDateString('fr-FR')}
                        </span>
                      </div>
                    </div>
                  ))}

                  {/* Add subscription form */}
                  {showSubForm && (
                    <div className="p-3 rounded-lg border border-primary/20 bg-primary/5 space-y-3 animate-fade-in">
                      <div className="grid gap-2">
                        <Label>Service *</Label>
                        <Input value={subServiceName} onChange={(e) => setSubServiceName(e.target.value)} placeholder="Ex: Hébergement, Maintenance..." />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="grid gap-2">
                          <Label>Fréquence</Label>
                          <Select value={subFrequency} onValueChange={(v) => setSubFrequency(v as RecurrenceFrequency)}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {Object.entries(FREQ_LABELS).map(([k, v]) => (
                                <SelectItem key={k} value={k}>{v}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="grid gap-2">
                          <Label>Date de début</Label>
                          <Input type="date" value={subStartDate} onChange={(e) => setSubStartDate(e.target.value)} />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="grid gap-2">
                          <Label>Montant</Label>
                          <Input type="number" value={subAmount || ''} onChange={(e) => setSubAmount(Number(e.target.value))} placeholder="0" />
                        </div>
                        <div className="grid gap-2">
                          <Label>Devise</Label>
                          <Select value={subCurrency} onValueChange={setSubCurrency}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {ALL_CURRENCIES.map((c) => (
                    <SelectItem key={c} value={c}>{c} — {CURRENCY_CONFIG[c].symbol}</SelectItem>
                  ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        📅 Échéance: <strong>{calculateDueDate(subStartDate, subFrequency) ? new Date(calculateDueDate(subStartDate, subFrequency)).toLocaleDateString('fr-FR') : '—'}</strong>
                      </p>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => setShowSubForm(false)}>Annuler</Button>
                        <Button size="sm" onClick={async () => {
                          if (!subServiceName) { toast.error('Nom du service requis'); return; }
                          await createSubscription({
                            clientName: selectedClient.name,
                            clientId: selectedClient.id,
                            serviceName: subServiceName,
                            frequency: subFrequency,
                            amount: subAmount,
                            currency: subCurrency,
                            startDate: subStartDate,
                            nextDueDate: calculateDueDate(subStartDate, subFrequency),
                            isActive: true,
                            autoRenew: true,
                          });
                          setShowSubForm(false);
                          setSubServiceName('');
                          setSubAmount(0);
                        }} className="bg-gradient-to-r from-primary to-secondary text-white">
                          Ajouter l'abonnement
                        </Button>
                      </div>
                    </div>
                  )}

                  {getSubscriptionsForClient(selectedClient.name).length === 0 && !showSubForm && (
                    <p className="text-xs text-muted-foreground">Aucun abonnement pour ce client</p>
                  )}
                </div>
              )}
              <Button onClick={handleSubmit} disabled={!formData.name.trim() || isSubmitting} className="w-full bg-gradient-to-r from-primary to-secondary text-white">
                {isSubmitting ? 'Enregistrement...' : selectedClient ? 'Mettre à jour' : 'Créer le client'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/20"><Users className="w-5 h-5 text-primary" /></div>
            <div><p className="text-2xl font-bold">{clients.length}</p><p className="text-xs text-muted-foreground">Clients</p></div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-secondary/10 to-secondary/5 border-secondary/20">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-secondary/20"><FileText className="w-5 h-5 text-secondary" /></div>
            <div><p className="text-2xl font-bold">{clients.reduce((sum, c) => sum + c.totalInvoices, 0)}</p><p className="text-xs text-muted-foreground">Factures</p></div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-green-500/10 to-green-500/5 border-green-500/20">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-green-500/20"><DollarSign className="w-5 h-5 text-green-600" /></div>
            <div><p className="text-2xl font-bold">{clients.reduce((sum, c) => sum + c.totalAmount, 0).toLocaleString()}</p><p className="text-xs text-muted-foreground">Total USD</p></div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-amber-500/10 to-amber-500/5 border-amber-500/20">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-500/20"><AlertCircle className="w-5 h-5 text-amber-600" /></div>
            <div><p className="text-2xl font-bold">{clients.reduce((sum, c) => sum + c.unpaidAmount, 0).toLocaleString()}</p><p className="text-xs text-muted-foreground">Impayés USD</p></div>
          </CardContent>
        </Card>
      </div>

      {/* Client Cards */}
      {filteredClients.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredClients.map(client => {
            const clientSubs = getSubscriptionsForClient(client.name);
            const activeSubs = clientSubs.filter(s => s.isActive);

            return (
              <Card key={client.id} className="group hover:shadow-lg transition-all duration-300 hover:-translate-y-1 overflow-hidden">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white font-bold">
                        {client.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <CardTitle className="text-base">{client.name}</CardTitle>
                        {client.city && (
                          <CardDescription className="flex items-center gap-1 text-xs">
                            <MapPin className="w-3 h-3" />
                            {client.city}, {client.country}
                          </CardDescription>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleOpenDialog(client)}>
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDelete(client.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-2 text-sm">
                    {client.email && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Mail className="w-4 h-4 text-primary" />
                        <span className="truncate">{client.email}</span>
                      </div>
                    )}
                    {client.phone && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Phone className="w-4 h-4 text-primary" />
                        <span>{client.phone}</span>
                      </div>
                    )}
                    {client.website && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Globe className="w-4 h-4 text-primary" />
                        <span className="truncate">{client.website}</span>
                      </div>
                    )}
                    {client.taxNumber && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Building className="w-4 h-4 text-primary" />
                        <span>TVA: {client.taxNumber}</span>
                      </div>
                    )}
                  </div>

                  {/* Subscription info */}
                  {clientSubs.length > 0 && (
                    <div className="pt-2 border-t space-y-1">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <RefreshCw className="w-3 h-3 text-primary" />
                        <span className="font-medium">Abonnements</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {clientSubs.map(sub => (
                          <Badge
                            key={sub.id}
                            variant={sub.isActive ? 'default' : 'secondary'}
                            className="text-[10px] gap-1"
                          >
                            {sub.serviceName}
                            {sub.isActive && (
                              <span className="text-[9px] opacity-75">
                                • {new Date(sub.nextDueDate).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}
                              </span>
                            )}
                          </Badge>
                        ))}
                      </div>
                      {activeSubs.length > 0 && (
                        <p className="text-[10px] text-muted-foreground">
                          {activeSubs.length} abonnement{activeSubs.length > 1 ? 's' : ''} actif{activeSubs.length > 1 ? 's' : ''}
                        </p>
                      )}
                    </div>
                  )}
                  
                  <div className="pt-3 border-t flex items-center justify-between">
                    <div className="flex gap-2">
                      <Badge variant="secondary" className="gap-1">
                        <FileText className="w-3 h-3" />
                        {client.totalInvoices}
                      </Badge>
                      <Badge 
                        variant="outline" 
                        className={cn(
                          "gap-1",
                          client.unpaidAmount > 0 ? "border-amber-500 text-amber-600" : "border-green-500 text-green-600"
                        )}
                      >
                        <DollarSign className="w-3 h-3" />
                        {client.totalAmount.toLocaleString()}
                      </Badge>
                    </div>
                    {client.lastInvoiceDate && (
                      <span className="text-xs text-muted-foreground">
                        {new Date(client.lastInvoiceDate).toLocaleDateString('fr-FR')}
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="text-center py-12">
          <CardContent>
            <Users className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
            <p className="text-muted-foreground">
              {searchQuery ? 'Aucun client trouvé' : 'Aucun client enregistré'}
            </p>
            <Button onClick={() => handleOpenDialog()} className="mt-4 gap-2" variant="outline">
              <Plus className="w-4 h-4" />
              Ajouter un client
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
