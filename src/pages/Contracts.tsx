import { useState, useMemo } from 'react';
import { Plus, FileText, Edit, Trash2, Send, CheckCircle2, Clock, XCircle, UserPlus, Wand2 } from 'lucide-react';
import { useContracts } from '@/hooks/useContracts';
import { useContractTemplates } from '@/hooks/useContractTemplates';
import { useClients } from '@/hooks/useClients';
import { useSubscriptions } from '@/hooks/useSubscriptions';
import { useProfile } from '@/hooks/useProfile';
import { Contract } from '@/types/contract';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import ContractEditor from '@/components/contracts/ContractEditor';
import { fillContractVariables } from '@/lib/contractVariables';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

const statusLabels: Record<string, { label: string; color: string; icon: any }> = {
  draft: { label: 'Brouillon', color: 'bg-muted text-muted-foreground', icon: FileText },
  pending: { label: 'En attente', color: 'bg-amber-500/20 text-amber-700', icon: Clock },
  active: { label: 'Actif', color: 'bg-green-500/20 text-green-700', icon: CheckCircle2 },
  completed: { label: 'Terminé', color: 'bg-blue-500/20 text-blue-700', icon: CheckCircle2 },
  cancelled: { label: 'Annulé', color: 'bg-destructive/20 text-destructive', icon: XCircle },
};

export default function Contracts() {
  const { contracts, loading, createContract, updateContract, deleteContract, addSignatory } = useContracts();
  const { templates } = useContractTemplates();
  const { clients, createClient } = useClients();
  const { subscriptions } = useSubscriptions();
  const { profile } = useProfile();

  const [showCreate, setShowCreate] = useState(false);
  const [editingContract, setEditingContract] = useState<Contract | null>(null);

  // form
  const [clientId, setClientId] = useState<string>('');
  const [subscriptionId, setSubscriptionId] = useState<string>('none');
  const [templateId, setTemplateId] = useState<string>('none');
  const [title, setTitle] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [totalAmount, setTotalAmount] = useState(0);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [notes, setNotes] = useState('');

  // quick client creation
  const [showQuickClient, setShowQuickClient] = useState(false);
  const [qcName, setQcName] = useState('');
  const [qcEmail, setQcEmail] = useState('');
  const [qcPhone, setQcPhone] = useState('');

  const selectedClient = useMemo(() => clients.find(c => c.id === clientId), [clients, clientId]);
  const selectedSubscription = useMemo(
    () => subscriptions.find(s => s.id === subscriptionId),
    [subscriptions, subscriptionId]
  );
  const clientSubscriptions = useMemo(
    () => subscriptions.filter(s => s.clientId === clientId),
    [subscriptions, clientId]
  );

  // When subscription changes → auto-fill dates and amount/currency
  const handleSelectSubscription = (id: string) => {
    setSubscriptionId(id);
    if (id === 'none') return;
    const sub = subscriptions.find(s => s.id === id);
    if (sub) {
      if (sub.startDate) setStartDate(sub.startDate);
      if (sub.endDate) setEndDate(sub.endDate);
      else if (sub.nextDueDate) setEndDate(sub.nextDueDate);
      if (sub.amount) setTotalAmount(sub.amount);
      if (sub.currency) setCurrency(sub.currency);
      if (sub.serviceName && !title) setTitle(`Contrat — ${sub.serviceName}`);
    }
  };

  const resetForm = () => {
    setClientId(''); setSubscriptionId('none'); setTemplateId('none');
    setTitle(''); setCurrency('USD'); setTotalAmount(0);
    setStartDate(''); setEndDate(''); setNotes('');
  };

  const handleQuickCreateClient = async () => {
    if (!qcName.trim()) return;
    await createClient({ name: qcName.trim(), email: qcEmail.trim() || undefined, phone: qcPhone.trim() || undefined } as any);
    // find newly created client (after refetch state updates async; do it via supabase directly)
    const { data } = await supabase.from('clients').select('*').eq('name', qcName.trim()).order('created_at', { ascending: false }).limit(1).single();
    if (data) setClientId(data.id);
    setQcName(''); setQcEmail(''); setQcPhone('');
    setShowQuickClient(false);
  };

  const handleCreate = async () => {
    if (!clientId) { toast.error('Sélectionnez un client'); return; }
    if (!title.trim()) { toast.error('Indiquez un titre'); return; }
    if (!selectedClient) return;

    // Build content from template + fill variables
    const tpl = templates.find(t => t.id === templateId);
    let content = tpl?.content || '';
    if (content) {
      content = fillContractVariables(content, {
        client: {
          name: selectedClient.name, email: selectedClient.email, phone: selectedClient.phone,
          address: selectedClient.address, city: selectedClient.city, country: selectedClient.country,
        },
        company: {
          name: profile?.companyName || '', email: profile?.companyEmail || '',
          phone: profile?.companyPhone || '', address: profile?.companyAddress || '',
          city: profile?.companyCity || '', country: profile?.companyCountry || '',
        },
        subscription: selectedSubscription ? {
          serviceName: selectedSubscription.serviceName, frequency: selectedSubscription.frequency,
          amount: selectedSubscription.amount, currency: selectedSubscription.currency,
          startDate: selectedSubscription.startDate, endDate: selectedSubscription.endDate,
          nextDueDate: selectedSubscription.nextDueDate,
        } : undefined,
        contract: { amount: totalAmount, currency, startDate, endDate },
      });
    }

    const id = await createContract({
      title, currency, totalAmount, content,
      startDate: startDate || undefined, endDate: endDate || undefined,
      notes: notes || undefined,
      clientId, subscriptionId: subscriptionId !== 'none' ? subscriptionId : undefined,
      templateId: templateId !== 'none' ? templateId : undefined,
    });

    if (id) {
      // Auto-add client as signatory if email is present
      if (selectedClient.email) {
        try { await addSignatory(id, selectedClient.name, selectedClient.email, 'client'); } catch {}
      } else {
        toast.info("Le client n'a pas d'email — ajoutez-le pour pouvoir lui envoyer le contrat");
      }
      setShowCreate(false);
      resetForm();
      setEditingContract({
        id, userId: '', title, content, status: 'draft',
        currency, totalAmount, startDate, endDate, notes,
        clientId, subscriptionId: subscriptionId !== 'none' ? subscriptionId : undefined,
        createdAt: '', updatedAt: '',
      });
    }
  };

  const handleDelete = async (contract: Contract) => {
    if (confirm(`Supprimer le contrat "${contract.title}" ?`)) await deleteContract(contract.id);
  };

  const handleSendForSignature = async (contract: Contract) => {
    await updateContract(contract.id, { status: 'pending' });
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" /></div>;
  }

  if (editingContract) {
    return <ContractEditor contract={editingContract} onBack={() => setEditingContract(null)} onUpdate={updateContract} />;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">Contrats</h1>
          <p className="text-muted-foreground mt-1 text-sm">Sélectionnez un client + un modèle, les variables se remplissent automatiquement</p>
        </div>
        <Button onClick={() => setShowCreate(true)} className="btn-facelect gap-2"><Plus className="w-4 h-4" /> Nouveau contrat</Button>
      </div>

      {contracts.length === 0 ? (
        <Card className="border-0 shadow-lg">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <FileText className="w-16 h-16 text-muted-foreground/30 mb-4" />
            <p className="text-muted-foreground mb-4">Aucun contrat créé</p>
            <Button onClick={() => setShowCreate(true)} className="btn-facelect gap-2"><Plus className="w-4 h-4" /> Créer votre premier contrat</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {contracts.map((contract) => {
            const statusInfo = statusLabels[contract.status] || statusLabels.draft;
            const StatusIcon = statusInfo.icon;
            const client = clients.find(c => c.id === contract.clientId);
            return (
              <Card key={contract.id} className="overflow-hidden border-0 shadow-md hover:shadow-xl transition-all duration-300">
                <CardHeader className="pb-3 bg-gradient-to-r from-primary/5 to-secondary/5">
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-lg line-clamp-1">{contract.title}</CardTitle>
                    <Badge className={`${statusInfo.color} border-0 gap-1`}>
                      <StatusIcon className="w-3 h-3" />{statusInfo.label}
                    </Badge>
                  </div>
                  {client && <p className="text-xs text-muted-foreground mt-1">Client : {client.name}</p>}
                </CardHeader>
                <CardContent className="pt-3">
                  <div className="space-y-2 text-sm text-muted-foreground">
                    {contract.totalAmount > 0 && <p className="font-semibold text-foreground">{contract.totalAmount.toLocaleString()} {contract.currency}</p>}
                    {contract.startDate && <p>Début: {new Date(contract.startDate).toLocaleDateString('fr-FR')}</p>}
                    {contract.endDate && <p>Fin: {new Date(contract.endDate).toLocaleDateString('fr-FR')}</p>}
                  </div>
                  <div className="flex gap-2 mt-4">
                    <Button variant="outline" size="sm" className="flex-1" onClick={() => setEditingContract(contract)}>
                      <Edit className="w-4 h-4 mr-1" /> Éditer
                    </Button>
                    {contract.status === 'draft' && (
                      <Button variant="outline" size="sm" onClick={() => handleSendForSignature(contract)}><Send className="w-4 h-4" /></Button>
                    )}
                    <Button variant="outline" size="sm" onClick={() => handleDelete(contract)} className="text-destructive"><Trash2 className="w-4 h-4" /></Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Wand2 className="w-5 h-5" /> Nouveau contrat</DialogTitle></DialogHeader>
          <div className="space-y-3">
            {/* Client selection */}
            <div className="space-y-2">
              <Label>Client *</Label>
              <div className="flex gap-2">
                <Select value={clientId} onValueChange={setClientId}>
                  <SelectTrigger className="flex-1"><SelectValue placeholder="Choisir un client" /></SelectTrigger>
                  <SelectContent>
                    {clients.length === 0 && <div className="p-2 text-xs text-muted-foreground">Aucun client. Créez-en un.</div>}
                    {clients.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.name} {c.email ? `(${c.email})` : ''}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button type="button" variant="outline" size="icon" onClick={() => setShowQuickClient(true)} title="Créer un client">
                  <UserPlus className="w-4 h-4" />
                </Button>
              </div>
              {selectedClient && !selectedClient.email && (
                <p className="text-xs text-amber-600">⚠ Ce client n'a pas d'email — il ne pourra pas recevoir le contrat pour signature</p>
              )}
            </div>

            {/* Template */}
            <div className="space-y-2">
              <Label>Modèle de contrat (optionnel)</Label>
              <Select value={templateId} onValueChange={setTemplateId}>
                <SelectTrigger><SelectValue placeholder="Sans modèle (rédiger manuellement)" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sans modèle</SelectItem>
                  {templates.map(t => <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>)}
                </SelectContent>
              </Select>
              {templates.length === 0 && (
                <p className="text-xs text-muted-foreground">Aucun modèle. Créez-en dans la page « Modèles de contrats ».</p>
              )}
            </div>

            {/* Subscription (auto-fill) */}
            {clientId && clientSubscriptions.length > 0 && (
              <div className="space-y-2">
                <Label>Abonnement lié (calcule les dates automatiquement)</Label>
                <Select value={subscriptionId} onValueChange={handleSelectSubscription}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Aucun</SelectItem>
                    {clientSubscriptions.map(s => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.serviceName} — échéance {new Date(s.nextDueDate).toLocaleDateString('fr-FR')}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <Label>Titre *</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Contrat de prestation de services" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Devise</Label>
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USD">USD</SelectItem>
                    <SelectItem value="EUR">EUR</SelectItem>
                    <SelectItem value="CDF">CDF</SelectItem>
                    <SelectItem value="XAF">XAF</SelectItem>
                    <SelectItem value="XOF">XOF</SelectItem>
                    <SelectItem value="GBP">GBP</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Montant total</Label>
                <Input type="number" value={totalAmount} onChange={(e) => setTotalAmount(Number(e.target.value))} min={0} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Date de début</Label>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Date de fin</Label>
                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>

            <div className="flex gap-3 pt-2">
              <Button variant="outline" onClick={() => { setShowCreate(false); resetForm(); }} className="flex-1">Annuler</Button>
              <Button onClick={handleCreate} className="flex-1 btn-facelect">Créer et rédiger</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Quick client creation */}
      <Dialog open={showQuickClient} onOpenChange={setShowQuickClient}>
        <DialogContent>
          <DialogHeader><DialogTitle>Nouveau client rapide</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2"><Label>Nom *</Label><Input value={qcName} onChange={e => setQcName(e.target.value)} /></div>
            <div className="space-y-2"><Label>Email (pour la signature)</Label><Input type="email" value={qcEmail} onChange={e => setQcEmail(e.target.value)} /></div>
            <div className="space-y-2"><Label>Téléphone</Label><Input value={qcPhone} onChange={e => setQcPhone(e.target.value)} /></div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowQuickClient(false)}>Annuler</Button>
              <Button className="flex-1" onClick={handleQuickCreateClient}>Créer</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}