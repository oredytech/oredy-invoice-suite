import { useState } from 'react';
import { Plus, Trash2, Edit2, BookOpen, Check, X } from 'lucide-react';
import { useSubscriptionServices, SubscriptionService } from '@/hooks/useSubscriptionServices';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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

export function ServicesCatalog() {
  const { services, loading, createService, deleteService } = useSubscriptionServices();
  const [showForm, setShowForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SubscriptionService | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [defaultPrice, setDefaultPrice] = useState(0);
  const [defaultCurrency, setDefaultCurrency] = useState('USD');
  const [defaultFrequency, setDefaultFrequency] = useState('monthly');

  const resetForm = () => {
    setName('');
    setDescription('');
    setDefaultPrice(0);
    setDefaultCurrency('USD');
    setDefaultFrequency('monthly');
  };

  const handleCreate = async () => {
    if (!name.trim()) return;
    await createService({ name, description, defaultPrice, defaultCurrency, defaultFrequency });
    resetForm();
    setShowForm(false);
  };

  const handleDelete = async () => {
    if (deleteTarget) {
      await deleteService(deleteTarget.id);
      setDeleteTarget(null);
    }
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
        <Button size="sm" onClick={() => setShowForm(true)} className="gap-1">
          <Plus className="w-4 h-4" />
          Ajouter
        </Button>
      </div>

      {services.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-8 text-center">
            <BookOpen className="w-10 h-10 text-muted-foreground/40 mb-3" />
            <p className="text-sm text-muted-foreground mb-3">
              Préparez vos services d'abonnement à l'avance pour les sélectionner facilement.
            </p>
            <Button variant="outline" size="sm" onClick={() => setShowForm(true)} className="gap-1">
              <Plus className="w-4 h-4" />
              Créer un service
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
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity text-destructive"
                    onClick={() => setDeleteTarget(service)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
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
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-primary" />
              Nouveau service prédéfini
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
              <Button variant="outline" onClick={() => { resetForm(); setShowForm(false); }}>Annuler</Button>
              <Button onClick={handleCreate} disabled={!name.trim()}>Créer le service</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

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
