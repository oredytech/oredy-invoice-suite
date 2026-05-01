import { useState } from 'react';
import { Plus, FileText, Trash2, Edit, Copy } from 'lucide-react';
import { useContractTemplates, ContractTemplate } from '@/hooks/useContractTemplates';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';

export const BUILTIN_VARIABLES = [
  '[Nom du client]', '[Email client]', '[Téléphone client]', '[Adresse client]',
  '[Entreprise]', '[Email entreprise]', '[Téléphone entreprise]', '[Adresse entreprise]',
  '[Date début]', '[Date fin]', '[Date du jour]',
  '[Montant]', '[Devise]', '[Service]', '[Fréquence]', '[Numéro contrat]',
];

export default function ContractTemplates() {
  const { templates, loading, createTemplate, updateTemplate, deleteTemplate } = useContractTemplates();
  const [editing, setEditing] = useState<ContractTemplate | null>(null);
  const [showDialog, setShowDialog] = useState(false);
  const [form, setForm] = useState<Partial<ContractTemplate>>({ title: '', content: '', category: '', customVariables: [] });
  const [newVar, setNewVar] = useState('');

  const openCreate = () => {
    setEditing(null);
    setForm({ title: '', content: '', category: '', customVariables: [] });
    setShowDialog(true);
  };

  const openEdit = (t: ContractTemplate) => {
    setEditing(t);
    setForm({ ...t });
    setShowDialog(true);
  };

  const handleSave = async () => {
    if (!form.title?.trim()) return;
    if (editing) await updateTemplate(editing.id, form);
    else await createTemplate(form);
    setShowDialog(false);
  };

  const insertVariable = (v: string) => {
    setForm(f => ({ ...f, content: (f.content || '') + ' ' + v }));
    toast.success(`${v} inséré`);
  };

  const addCustomVar = () => {
    if (!newVar.trim()) return;
    const cleaned = newVar.startsWith('[') ? newVar : `[${newVar}]`;
    setForm(f => ({ ...f, customVariables: [...(f.customVariables || []), cleaned] }));
    setNewVar('');
  };

  if (loading) return <div className="flex justify-center py-12"><div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" /></div>;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">Modèles de contrats</h1>
          <p className="text-muted-foreground mt-1 text-sm">Créez des modèles avec variables qui se complètent automatiquement à partir du client</p>
        </div>
        <Button onClick={openCreate} className="gap-2"><Plus className="w-4 h-4" /> Nouveau modèle</Button>
      </div>

      {templates.length === 0 ? (
        <Card><CardContent className="py-16 flex flex-col items-center text-center">
          <FileText className="w-12 h-12 text-muted-foreground/30 mb-3" />
          <p className="text-muted-foreground mb-3">Aucun modèle de contrat</p>
          <Button onClick={openCreate} className="gap-2"><Plus className="w-4 h-4" /> Créer le premier modèle</Button>
        </CardContent></Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map(t => (
            <Card key={t.id} className="border-0 shadow-md hover:shadow-lg transition">
              <CardHeader className="pb-2">
                <CardTitle className="text-base line-clamp-1">{t.title}</CardTitle>
                {t.category && <Badge variant="secondary" className="w-fit">{t.category}</Badge>}
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground line-clamp-3 mb-3">{t.content || 'Aucun contenu'}</p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="flex-1" onClick={() => openEdit(t)}><Edit className="w-3 h-3 mr-1" /> Modifier</Button>
                  <Button variant="outline" size="sm" className="text-destructive" onClick={() => { if (confirm('Supprimer ce modèle ?')) deleteTemplate(t.id); }}>
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? 'Modifier le modèle' : 'Nouveau modèle de contrat'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-2">
                <Label>Titre *</Label>
                <Input value={form.title || ''} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Contrat de prestation web" />
              </div>
              <div className="space-y-2">
                <Label>Catégorie</Label>
                <Input value={form.category || ''} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} placeholder="Service / Vente..." />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input value={form.description || ''} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
            </div>

            <div className="space-y-2">
              <Label>Variables disponibles (cliquez pour insérer)</Label>
              <div className="flex flex-wrap gap-1 p-2 border rounded-md bg-muted/30 max-h-32 overflow-y-auto">
                {BUILTIN_VARIABLES.map(v => (
                  <button key={v} type="button" onClick={() => insertVariable(v)}
                    className="text-xs px-2 py-1 rounded bg-primary/10 hover:bg-primary/20 text-primary">
                    {v}
                  </button>
                ))}
                {(form.customVariables || []).map(v => (
                  <button key={v} type="button" onClick={() => insertVariable(v)}
                    className="text-xs px-2 py-1 rounded bg-secondary/30 hover:bg-secondary/50">
                    {v}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <Input placeholder="Variable personnalisée (ex: Numéro projet)" value={newVar} onChange={e => setNewVar(e.target.value)} className="flex-1" />
                <Button type="button" variant="outline" onClick={addCustomVar}>Ajouter</Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Contenu du contrat *</Label>
              <Textarea
                rows={14}
                value={form.content || ''}
                onChange={e => setForm(f => ({ ...f, content: e.target.value }))}
                placeholder={`Entre les soussignés :\n\n[Entreprise], représentée par...\nci-après dénommée "le Prestataire",\n\nET\n\n[Nom du client], demeurant à [Adresse client],\nci-après dénommé "le Client",\n\nIl a été convenu...\n\nMontant : [Montant] [Devise]\nDébut : [Date début]\nFin : [Date fin]`}
                className="font-mono text-sm"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowDialog(false)}>Annuler</Button>
              <Button className="flex-1" onClick={handleSave}>{editing ? 'Enregistrer' : 'Créer le modèle'}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}