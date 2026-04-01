import { useState, useEffect, useRef, useCallback } from 'react';
import { ArrowLeft, Save, Send, UserPlus, Trash2, Link, Copy, Check } from 'lucide-react';
import { Contract, ContractSignatory } from '@/types/contract';
import { useContracts } from '@/hooks/useContracts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import SignaturePad from './SignaturePad';

interface ContractEditorProps {
  contract: Contract;
  onBack: () => void;
  onUpdate: (id: string, data: Partial<Contract>) => Promise<void>;
}

export default function ContractEditor({ contract, onBack, onUpdate }: ContractEditorProps) {
  const { getSignatories, addSignatory, removeSignatory } = useContracts();
  const [content, setContent] = useState(contract.content);
  const [title, setTitle] = useState(contract.title);
  const [signatories, setSignatories] = useState<ContractSignatory[]>([]);
  const [showAddSignatory, setShowAddSignatory] = useState(false);
  const [sigName, setSigName] = useState('');
  const [sigEmail, setSigEmail] = useState('');
  const [sigRole, setSigRole] = useState('Signataire');
  const [saving, setSaving] = useState(false);
  const [copiedLink, setCopiedLink] = useState<string | null>(null);
  const saveTimeout = useRef<ReturnType<typeof setTimeout>>();

  const loadSignatories = useCallback(async () => {
    const sigs = await getSignatories(contract.id);
    setSignatories(sigs);
  }, [contract.id, getSignatories]);

  useEffect(() => { loadSignatories(); }, [loadSignatories]);

  // Auto-save content
  const handleContentChange = (newContent: string) => {
    setContent(newContent);
    if (saveTimeout.current) clearTimeout(saveTimeout.current);
    saveTimeout.current = setTimeout(async () => {
      await onUpdate(contract.id, { content: newContent });
    }, 2000);
  };

  const handleSave = async () => {
    setSaving(true);
    await onUpdate(contract.id, { title, content });
    setSaving(false);
    toast.success('Contrat sauvegardé');
  };

  const handleAddSignatory = async () => {
    if (!sigName.trim() || !sigEmail.trim()) return;
    try {
      await addSignatory(contract.id, sigName, sigEmail, sigRole);
      setSigName(''); setSigEmail(''); setSigRole('Signataire');
      setShowAddSignatory(false);
      await loadSignatories();
    } catch (err) {
      console.error('Error adding signatory:', err);
    }
  };

  const handleRemoveSignatory = async (id: string) => {
    await removeSignatory(id);
    loadSignatories();
  };

  const getSigningLink = (signatory: ContractSignatory) => {
    return `${window.location.origin}/sign-contract/${contract.id}?token=${signatory.signingToken}`;
  };

  const copyLink = (signatory: ContractSignatory) => {
    const link = getSigningLink(signatory);
    navigator.clipboard.writeText(link);
    setCopiedLink(signatory.id);
    toast.success('Lien copié !');
    setTimeout(() => setCopiedLink(null), 2000);
  };

  const handleSendForSignature = async () => {
    if (signatories.length === 0) {
      toast.error('Ajoutez au moins un signataire');
      return;
    }
    await onUpdate(contract.id, { status: 'pending', content });
    toast.success('Contrat envoyé pour signature');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="text-xl font-bold border-0 p-0 h-auto focus-visible:ring-0 bg-transparent"
              placeholder="Titre du contrat"
            />
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleSave} disabled={saving} className="gap-2">
            <Save className="w-4 h-4" />
            {saving ? 'Sauvegarde...' : 'Sauvegarder'}
          </Button>
          <Button onClick={handleSendForSignature} className="btn-facelect gap-2">
            <Send className="w-4 h-4" /> Envoyer pour signature
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Contract Editor */}
        <div className="lg:col-span-2">
          <Card className="border-0 shadow-lg">
            <CardHeader className="bg-gradient-to-r from-primary/5 to-secondary/5">
              <CardTitle className="text-lg">Contenu du contrat</CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              <Textarea
                value={content}
                onChange={(e) => handleContentChange(e.target.value)}
                placeholder={`CONTRAT DE PRESTATION DE SERVICES

Entre les soussignés :

1. [Nom de la première partie], ci-après dénommé "le Prestataire"
   Adresse : ...
   
2. [Nom de la deuxième partie], ci-après dénommé "le Client"
   Adresse : ...

Il a été convenu ce qui suit :

ARTICLE 1 – OBJET DU CONTRAT
Le présent contrat a pour objet de définir les conditions dans lesquelles le Prestataire fournira les services suivants au Client :
- ...

ARTICLE 2 – DURÉE
Le présent contrat prend effet à compter du ... pour une durée de ...

ARTICLE 3 – RÉMUNÉRATION
En contrepartie des services fournis, le Client versera au Prestataire la somme de ...

ARTICLE 4 – OBLIGATIONS DES PARTIES
4.1 Le Prestataire s'engage à :
- ...

4.2 Le Client s'engage à :
- ...

ARTICLE 5 – RÉSILIATION
...

ARTICLE 6 – DROIT APPLICABLE
Le présent contrat est soumis au droit de ...

Fait à ..., le ...

Signatures des parties :`}
                className="min-h-[500px] font-mono text-sm leading-relaxed resize-y"
              />
            </CardContent>
          </Card>
        </div>

        {/* Signatories Panel */}
        <div className="space-y-4">
          <Card className="border-0 shadow-lg">
            <CardHeader className="bg-gradient-to-r from-secondary/5 to-accent/5 pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg flex items-center gap-2">
                  <UserPlus className="w-5 h-5" />
                  Signataires
                </CardTitle>
                <Button variant="outline" size="sm" onClick={() => setShowAddSignatory(true)}>
                  <UserPlus className="w-4 h-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="pt-3">
              {signatories.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">Aucun signataire ajouté</p>
              ) : (
                <div className="space-y-3">
                  {signatories.map((sig) => (
                    <div key={sig.id} className="p-3 rounded-xl bg-muted/30 space-y-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium text-sm">{sig.name}</p>
                          <p className="text-xs text-muted-foreground">{sig.email}</p>
                        </div>
                        <Badge className={sig.status === 'signed' ? 'bg-green-500/20 text-green-700 border-0' : 'bg-amber-500/20 text-amber-700 border-0'}>
                          {sig.status === 'signed' ? 'Signé' : 'En attente'}
                        </Badge>
                      </div>
                      <div className="flex gap-2">
                        <Button variant="ghost" size="sm" className="flex-1 text-xs gap-1" onClick={() => copyLink(sig)}>
                          {copiedLink === sig.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          {copiedLink === sig.id ? 'Copié !' : 'Copier le lien'}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => handleRemoveSignatory(sig.id)} className="text-destructive">
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Contract Info */}
          <Card className="border-0 shadow-md">
            <CardContent className="pt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Statut</span>
                <Badge variant="outline">{contract.status === 'draft' ? 'Brouillon' : contract.status}</Badge>
              </div>
              {contract.totalAmount > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Montant</span>
                  <span className="font-semibold">{contract.totalAmount.toLocaleString()} {contract.currency}</span>
                </div>
              )}
              {contract.startDate && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Début</span>
                  <span>{new Date(contract.startDate).toLocaleDateString('fr-FR')}</span>
                </div>
              )}
              {contract.endDate && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Fin</span>
                  <span>{new Date(contract.endDate).toLocaleDateString('fr-FR')}</span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Add Signatory Dialog */}
      <Dialog open={showAddSignatory} onOpenChange={setShowAddSignatory}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Ajouter un signataire</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nom *</Label>
              <Input value={sigName} onChange={(e) => setSigName(e.target.value)} placeholder="Nom complet" />
            </div>
            <div className="space-y-2">
              <Label>Email *</Label>
              <Input type="email" value={sigEmail} onChange={(e) => setSigEmail(e.target.value)} placeholder="email@exemple.com" />
            </div>
            <div className="space-y-2">
              <Label>Rôle</Label>
              <Input value={sigRole} onChange={(e) => setSigRole(e.target.value)} placeholder="Signataire" />
            </div>
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setShowAddSignatory(false)} className="flex-1">Annuler</Button>
              <Button onClick={handleAddSignatory} className="flex-1 btn-facelect">Ajouter</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
