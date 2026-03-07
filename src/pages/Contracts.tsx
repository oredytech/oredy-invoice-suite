import { useState } from 'react';
import { Plus, FileText, Edit, Trash2, Eye, Send, Users, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { useContracts } from '@/hooks/useContracts';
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

const statusLabels: Record<string, { label: string; color: string; icon: any }> = {
  draft: { label: 'Brouillon', color: 'bg-muted text-muted-foreground', icon: FileText },
  pending: { label: 'En attente', color: 'bg-amber-500/20 text-amber-700', icon: Clock },
  active: { label: 'Actif', color: 'bg-green-500/20 text-green-700', icon: CheckCircle2 },
  completed: { label: 'Terminé', color: 'bg-blue-500/20 text-blue-700', icon: CheckCircle2 },
  cancelled: { label: 'Annulé', color: 'bg-destructive/20 text-destructive', icon: XCircle },
};

export default function Contracts() {
  const { contracts, loading, createContract, updateContract, deleteContract } = useContracts();
  const [showCreate, setShowCreate] = useState(false);
  const [editingContract, setEditingContract] = useState<Contract | null>(null);
  const [title, setTitle] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [totalAmount, setTotalAmount] = useState(0);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [notes, setNotes] = useState('');

  const resetForm = () => {
    setTitle(''); setCurrency('USD'); setTotalAmount(0);
    setStartDate(''); setEndDate(''); setNotes('');
  };

  const handleCreate = async () => {
    if (!title.trim()) return;
    const id = await createContract({ title, currency, totalAmount, startDate: startDate || undefined, endDate: endDate || undefined, notes: notes || undefined });
    if (id) {
      setShowCreate(false);
      resetForm();
      // Open editor for the new contract
      setEditingContract({ id, userId: '', title, content: '', status: 'draft', currency, totalAmount, startDate, endDate, notes, createdAt: '', updatedAt: '' });
    }
  };

  const handleDelete = async (contract: Contract) => {
    if (confirm(`Supprimer le contrat "${contract.title}" ?`)) {
      await deleteContract(contract.id);
    }
  };

  const handleSendForSignature = async (contract: Contract) => {
    await updateContract(contract.id, { status: 'pending' });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (editingContract) {
    return (
      <ContractEditor
        contract={editingContract}
        onBack={() => setEditingContract(null)}
        onUpdate={updateContract}
      />
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">Contrats</h1>
          <p className="text-muted-foreground mt-1 text-sm">Rédigez, partagez et signez vos contrats</p>
        </div>
        <Button onClick={() => setShowCreate(true)} className="btn-facelect gap-2">
          <Plus className="w-4 h-4" /> Nouveau contrat
        </Button>
      </div>

      {contracts.length === 0 ? (
        <Card className="border-0 shadow-lg">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <FileText className="w-16 h-16 text-muted-foreground/30 mb-4" />
            <p className="text-muted-foreground mb-4">Aucun contrat créé</p>
            <Button onClick={() => setShowCreate(true)} className="btn-facelect gap-2">
              <Plus className="w-4 h-4" /> Créer votre premier contrat
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {contracts.map((contract) => {
            const statusInfo = statusLabels[contract.status] || statusLabels.draft;
            const StatusIcon = statusInfo.icon;
            return (
              <Card key={contract.id} className="overflow-hidden border-0 shadow-md hover:shadow-xl transition-all duration-300 group">
                <CardHeader className="pb-3 bg-gradient-to-r from-primary/5 to-secondary/5">
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-lg line-clamp-1">{contract.title}</CardTitle>
                    <Badge className={`${statusInfo.color} border-0 gap-1`}>
                      <StatusIcon className="w-3 h-3" />
                      {statusInfo.label}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="pt-3">
                  <div className="space-y-2 text-sm text-muted-foreground">
                    {contract.totalAmount > 0 && (
                      <p className="font-semibold text-foreground">{contract.totalAmount.toLocaleString()} {contract.currency}</p>
                    )}
                    {contract.startDate && <p>Début: {new Date(contract.startDate).toLocaleDateString('fr-FR')}</p>}
                    {contract.endDate && <p>Fin: {new Date(contract.endDate).toLocaleDateString('fr-FR')}</p>}
                    <p className="text-xs">Créé le {new Date(contract.createdAt).toLocaleDateString('fr-FR')}</p>
                  </div>
                  <div className="flex gap-2 mt-4">
                    <Button variant="outline" size="sm" className="flex-1" onClick={() => setEditingContract(contract)}>
                      <Edit className="w-4 h-4 mr-1" /> Éditer
                    </Button>
                    {contract.status === 'draft' && (
                      <Button variant="outline" size="sm" onClick={() => handleSendForSignature(contract)}>
                        <Send className="w-4 h-4" />
                      </Button>
                    )}
                    <Button variant="outline" size="sm" onClick={() => handleDelete(contract)} className="text-destructive hover:text-destructive">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Nouveau contrat</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Titre *</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Contrat de prestation de services" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Devise</Label>
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USD">USD</SelectItem>
                    <SelectItem value="EUR">EUR</SelectItem>
                    <SelectItem value="CDF">CDF</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Montant total</Label>
                <Input type="number" value={totalAmount} onChange={(e) => setTotalAmount(Number(e.target.value))} min={0} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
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
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes supplémentaires..." />
            </div>
            <div className="flex gap-3 pt-2">
              <Button variant="outline" onClick={() => { setShowCreate(false); resetForm(); }} className="flex-1">Annuler</Button>
              <Button onClick={handleCreate} className="flex-1 btn-facelect">Créer et rédiger</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
