import { useState } from 'react';
import { Plus, Trash2, Edit2, BookOpen } from 'lucide-react';
import { toast } from 'sonner';
import { useSubscriptionServices, SubscriptionService } from '@/hooks/useSubscriptionServices';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const FREQ_LABELS: Record<string, string> = {
  weekly: 'Hebdomadaire',
  monthly: 'Mensuel',
  quarterly: 'Trimestriel',
  yearly: 'Annuel',
};

const CURRENCY_LABELS: Record<string, string> = {
  USD: 'USD ($)',
  CDF: 'CDF (Fc)',
  EUR: 'EUR (€)',
};

interface ServiceFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: () => void;
  title: string;
  submitLabel: string;
  name: string; setName: (v: string) => void;
  description: string; setDescription: (v: string) => void;
  defaultPrice: number; setDefaultPrice: (v: number) => void;
  defaultCurrency: string; setDefaultCurrency: (v: string) => void;
  defaultFrequency: string; setDefaultFrequency: (v: string) => void;
}

function ServiceFormDialog({ open, onOpenChange, onSubmit, title, submitLabel, name, setName, description, setDescription, defaultPrice, setDefaultPrice, defaultCurrency, setDefaultCurrency, defaultFrequency, setDefaultFrequency }: ServiceFormProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-primary" />
            {title}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Nom du service *</Label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="Ex: Hébergement web, Internet, Maintenance..." />
          </div>
          <div className="space-y-2">
            <Label>Description</Label>
            <Input value={description} onChange={e => setDescription(e.target.value)} placeholder="Description optionnelle..." />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Prix par défaut</Label>
              <Input type="number" value={defaultPrice || ''} onChange={e => setDefaultPrice(Number(e.target.value))} placeholder="0" />
            </div>
            <div className="space-y-2">
              <Label>Devise</Label>
              <Select value={defaultCurrency} onValueChange={setDefaultCurrency}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(CURRENCY_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Fréquence par défaut</Label>
            <Select value={defaultFrequency} onValueChange={setDefaultFrequency}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(FREQ_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Annuler</Button>
            <Button onClick={onSubmit} disabled={!name.trim()}>{submitLabel}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface ServicesCatalogProps {
  onRenamed?: (previousName: string, newName: string) => Promise<boolean>;
}

export function ServicesCatalog({ onRenamed }: ServicesCatalogProps) {
  const { services, loading, createService, updateService, deleteService } = useSubscriptionServices();
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<SubscriptionService | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SubscriptionService | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [defaultPrice, setDefaultPrice] = useState(0);
  const [defaultCurrency, setDefaultCurrency] = useState('USD');
  const [defaultFrequency, setDefaultFrequency] = useState('monthly');

  const resetForm = () => {
    setName(''); setDescription(''); setDefaultPrice(0);
    setDefaultCurrency('USD'); setDefaultFrequency('monthly');
  };

  const handleCreate = async () => {
    if (!name.trim()) return;
    // Duplicate detection
    const duplicate = services.find(s => s.name.toLowerCase().trim() === name.toLowerCase().trim());
    if (duplicate) {
      toast.error(`Le service "${duplicate.name}" existe déjà dans le catalogue`);
      return;
    }
    await createService({ name, description, defaultPrice, defaultCurrency, defaultFrequency });
    resetForm(); setShowForm(false);
  };

  const openEdit = (s: SubscriptionService) => {
    setName(s.name);
    setDescription(s.description || '');
    setDefaultPrice(s.defaultPrice);
    setDefaultCurrency(s.defaultCurrency);
    setDefaultFrequency(s.defaultFrequency);
    setEditTarget(s);
  };

  const handleUpdate = async () => {
    if (!editTarget || !name.trim()) return;
    const duplicate = services.find(s => s.id !== editTarget.id && s.name.trim().toLowerCase() === name.trim().toLowerCase());
    if (duplicate) {
      toast.error(`Le service "${duplicate.name}" existe déjà dans le catalogue`);
      return;
    }
    const previousName = editTarget.name;
    const saved = await updateService(editTarget.id, { name: name.trim(), description, defaultPrice, defaultCurrency, defaultFrequency });
    if (!saved) return;
    if (onRenamed && previousName.trim().toLowerCase() !== name.trim().toLowerCase()) {
      await onRenamed(previousName, name.trim());
    }
    resetForm(); setEditTarget(null);
  };

  const handleDelete = async () => {
    if (deleteTarget) { await deleteService(deleteTarget.id); setDeleteTarget(null); }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-32">
        <div className="w-6 h-6 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-semibold">Catalogue de services</h2>
          <Badge variant="secondary">{services.length}</Badge>
        </div>
        <Button size="sm" onClick={() => { resetForm(); setShowForm(true); }} className="gap-1">
          <Plus className="w-4 h-4" /> Ajouter
        </Button>
      </div>

      {services.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-8 text-center">
            <BookOpen className="w-10 h-10 text-muted-foreground/40 mb-3" />
            <p className="text-sm text-muted-foreground mb-3">
              Préparez vos services d'abonnement à l'avance pour les sélectionner facilement.
            </p>
            <Button variant="outline" size="sm" onClick={() => { resetForm(); setShowForm(true); }} className="gap-1">
              <Plus className="w-4 h-4" /> Créer un service
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {services.map(service => (
            <Card key={service.id} className="group hover:shadow-md transition-shadow">
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-2">
                  <h3 className="font-semibold text-sm">{service.name}</h3>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(service)}>
                      <Edit2 className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleteTarget(service)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
                {service.description && (
                  <p className="text-xs text-muted-foreground mb-2 line-clamp-2">{service.description}</p>
                )}
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="outline" className="text-xs">
                    {service.defaultPrice.toLocaleString()} {service.defaultCurrency}
                  </Badge>
                  <Badge variant="outline" className="text-xs">
                    {FREQ_LABELS[service.defaultFrequency] || service.defaultFrequency}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Dialog */}
      <ServiceFormDialog
        open={showForm} onOpenChange={(v) => { if (!v) resetForm(); setShowForm(v); }}
        onSubmit={handleCreate} title="Nouveau service prédéfini" submitLabel="Créer le service"
        name={name} setName={setName} description={description} setDescription={setDescription}
        defaultPrice={defaultPrice} setDefaultPrice={setDefaultPrice}
        defaultCurrency={defaultCurrency} setDefaultCurrency={setDefaultCurrency}
        defaultFrequency={defaultFrequency} setDefaultFrequency={setDefaultFrequency}
      />

      {/* Edit Dialog */}
      <ServiceFormDialog
        open={!!editTarget} onOpenChange={(v) => { if (!v) { resetForm(); setEditTarget(null); } }}
        onSubmit={handleUpdate} title="Modifier le service" submitLabel="Enregistrer"
        name={name} setName={setName} description={description} setDescription={setDescription}
        defaultPrice={defaultPrice} setDefaultPrice={setDefaultPrice}
        defaultCurrency={defaultCurrency} setDefaultCurrency={setDefaultCurrency}
        defaultFrequency={defaultFrequency} setDefaultFrequency={setDefaultFrequency}
      />

      {/* Delete Confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer "{deleteTarget?.name}" ?</AlertDialogTitle>
            <AlertDialogDescription>
              Ce service sera retiré du catalogue. Les abonnements existants ne seront pas affectés.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
