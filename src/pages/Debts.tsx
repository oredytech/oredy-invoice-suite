import { useState } from 'react';
import {
  CreditCard, Plus, DollarSign, AlertTriangle, CheckCircle2,
  Clock, Trash2, Search, Banknote,
} from 'lucide-react';
import { useDebts, Debt } from '@/hooks/useDebts';
import { useClients } from '@/hooks/useClients';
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

export default function Debts() {
  const { debts, loading, createDebt, recordPayment, deleteDebt, getOverdueDebts, getTotalOwed } = useDebts();
  const { clients } = useClients();
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [selectedDebt, setSelectedDebt] = useState<Debt | null>(null);
  const [paymentAmount, setPaymentAmount] = useState(0);
  const [filter, setFilter] = useState<string>('all');

  // Form
  const [clientName, setClientName] = useState('');
  const [totalAmount, setTotalAmount] = useState(0);
  const [currency, setCurrency] = useState('USD');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');

  const overdueDebts = getOverdueDebts();
  const totalOwed = getTotalOwed();

  const filteredDebts = debts.filter(d => {
    if (filter !== 'all' && d.status !== filter) return false;
    if (search && !d.clientName.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const handleCreate = async () => {
    if (!clientName || !totalAmount || !dueDate) {
      toast.error('Remplissez tous les champs obligatoires');
      return;
    }
    const client = clients.find(c => c.name.toLowerCase() === clientName.toLowerCase());
    await createDebt({
      clientId: client?.id,
      clientName,
      totalAmount,
      paidAmount: 0,
      remainingAmount: totalAmount,
      currency,
      dueDate,
      status: 'pending',
      notes: notes || undefined,
      notificationSent: false,
    });
    setShowCreate(false);
    setClientName(''); setTotalAmount(0); setNotes(''); setDueDate('');
  };

  const handlePayment = async () => {
    if (!selectedDebt || paymentAmount <= 0) return;
    await recordPayment(selectedDebt.id, paymentAmount);
    setShowPayment(false);
    setPaymentAmount(0);
  };

  const statusConfig: Record<string, { label: string; color: string; icon: any }> = {
    pending: { label: 'En attente', color: 'bg-amber-500/20 text-amber-700', icon: Clock },
    partial: { label: 'Partiel', color: 'bg-blue-500/20 text-blue-700', icon: DollarSign },
    paid: { label: 'Payé', color: 'bg-green-500/20 text-green-700', icon: CheckCircle2 },
    overdue: { label: 'En retard', color: 'bg-red-500/20 text-red-700', icon: AlertTriangle },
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
          <p className="text-muted-foreground mt-1 text-sm">Suivez les créances et paiements de vos clients</p>
        </div>
        <Button onClick={() => setShowCreate(true)} className="gap-2 bg-gradient-to-r from-primary to-secondary text-white">
          <Plus className="w-4 h-4" /> Nouvelle dette
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-0 shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <CreditCard className="w-4 h-4 text-primary" />
              <p className="text-xs text-muted-foreground">Total dettes</p>
            </div>
            <p className="text-2xl font-bold">{debts.length}</p>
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
              <p className="text-xs text-muted-foreground">Total dû</p>
            </div>
            <p className="text-2xl font-bold">{totalOwed.toLocaleString()} $</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-green-500/10 to-green-500/5 border-0 shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle2 className="w-4 h-4 text-green-600" />
              <p className="text-xs text-muted-foreground">Réglées</p>
            </div>
            <p className="text-2xl font-bold">{debts.filter(d => d.status === 'paid').length}</p>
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
                  {d.clientName}: {d.remainingAmount.toLocaleString()} {d.currency}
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
          <Input placeholder="Rechercher un client..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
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
                        Échéance: {new Date(debt.dueDate).toLocaleDateString('fr-FR')}
                      </p>
                    </div>
                    <Badge className={`${config.color} border-0 gap-1`}>
                      <Icon className="w-3 h-3" /> {config.label}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Total:</span>
                    <span className="font-bold">{debt.totalAmount.toLocaleString()} {debt.currency}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Payé:</span>
                    <span className="text-green-600 font-medium">{debt.paidAmount.toLocaleString()} {debt.currency}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Reste:</span>
                    <span className="text-red-600 font-bold">{debt.remainingAmount.toLocaleString()} {debt.currency}</span>
                  </div>
                  <Progress value={progress} className="h-2" />
                  <p className="text-xs text-muted-foreground text-right">{Math.round(progress)}% payé</p>
                  {debt.notes && <p className="text-xs text-muted-foreground italic">{debt.notes}</p>}
                  <div className="flex gap-2 pt-2 border-t">
                    {debt.status !== 'paid' && (
                      <Button
                        variant="outline" size="sm" className="flex-1 gap-1 text-green-600"
                        onClick={() => { setSelectedDebt(debt); setPaymentAmount(0); setShowPayment(true); }}
                      >
                        <Banknote className="w-3 h-3" /> Paiement
                      </Button>
                    )}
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
            <p className="text-muted-foreground">Aucune dette enregistrée</p>
          </CardContent>
        </Card>
      )}

      {/* Create Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-primary" /> Nouvelle dette
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Client *</Label>
              <Input value={clientName} onChange={e => setClientName(e.target.value)} placeholder="Nom du client" list="debt-clients" />
              <datalist id="debt-clients">
                {clients.map(c => <option key={c.id} value={c.name} />)}
              </datalist>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Montant *</Label>
                <Input type="number" value={totalAmount || ''} onChange={e => setTotalAmount(Number(e.target.value))} />
              </div>
              <div className="space-y-2">
                <Label>Devise</Label>
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USD">USD</SelectItem>
                    <SelectItem value="CDF">CDF</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Date d'échéance *</Label>
              <Input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} />
            </div>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setShowCreate(false)}>Annuler</Button>
              <Button onClick={handleCreate} className="bg-gradient-to-r from-primary to-secondary text-white">Créer</Button>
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
    </div>
  );
}
