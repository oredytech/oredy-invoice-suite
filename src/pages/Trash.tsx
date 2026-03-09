import { useState, useEffect, useCallback } from 'react';
import { Trash2, RotateCcw, AlertTriangle, FileText, Users, Package, FileSignature, CreditCard } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface TrashItem {
  id: string;
  label: string;
  subLabel: string;
  deletedAt: string;
  type: 'invoice' | 'client' | 'product' | 'contract' | 'debt';
}

export default function Trash() {
  const { user } = useOfflineAuth();
  const [items, setItems] = useState<TrashItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');
  const [confirmAction, setConfirmAction] = useState<{ item: TrashItem; action: 'restore' | 'delete' } | null>(null);

  const fetchTrash = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const [invoices, clients, products, contracts, debts] = await Promise.all([
        supabase.from('invoices').select('id, invoice_number, client_name, deleted_at').eq('user_id', user.id).not('deleted_at', 'is', null),
        supabase.from('clients').select('id, name, email, deleted_at').eq('user_id', user.id).not('deleted_at', 'is', null),
        supabase.from('products').select('id, name, category, deleted_at').eq('user_id', user.id).not('deleted_at', 'is', null),
        supabase.from('contracts').select('id, title, status, deleted_at').eq('user_id', user.id).not('deleted_at', 'is', null),
        supabase.from('debts').select('id, client_name, total_amount, currency, deleted_at').eq('user_id', user.id).not('deleted_at', 'is', null),
      ]);

      const all: TrashItem[] = [
        ...(invoices.data || []).map(i => ({ id: i.id, label: `Facture ${i.invoice_number}`, subLabel: i.client_name, deletedAt: i.deleted_at!, type: 'invoice' as const })),
        ...(clients.data || []).map(c => ({ id: c.id, label: c.name, subLabel: c.email || '', deletedAt: c.deleted_at!, type: 'client' as const })),
        ...(products.data || []).map(p => ({ id: p.id, label: p.name, subLabel: p.category || '', deletedAt: p.deleted_at!, type: 'product' as const })),
        ...(contracts.data || []).map(c => ({ id: c.id, label: c.title, subLabel: c.status, deletedAt: c.deleted_at!, type: 'contract' as const })),
        ...(debts.data || []).map(d => ({ id: d.id, label: d.client_name, subLabel: `${d.total_amount} ${d.currency}`, deletedAt: d.deleted_at!, type: 'debt' as const })),
      ].sort((a, b) => new Date(b.deletedAt).getTime() - new Date(a.deletedAt).getTime());

      setItems(all);
    } catch (e) {
      console.error('Error fetching trash:', e);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => { fetchTrash(); }, [fetchTrash]);

  const tableMap: Record<string, string> = {
    invoice: 'invoices', client: 'clients', product: 'products', contract: 'contracts', debt: 'debts',
  };

  const handleRestore = async (item: TrashItem) => {
    try {
      const { error } = await (supabase.from(tableMap[item.type] as any) as any).update({ deleted_at: null }).eq('id', item.id);
      if (error) throw error;
      toast.success('Élément restauré');
      setItems(prev => prev.filter(i => i.id !== item.id));
    } catch (e) {
      console.error(e);
      toast.error('Erreur lors de la restauration');
    }
  };

  const handlePermanentDelete = async (item: TrashItem) => {
    try {
      const { error } = await supabase.from(tableMap[item.type] as any).delete().eq('id', item.id);
      if (error) throw error;
      toast.success('Élément supprimé définitivement');
      setItems(prev => prev.filter(i => i.id !== item.id));
    } catch (e) {
      console.error(e);
      toast.error('Erreur lors de la suppression');
    }
  };

  const handleEmptyTrash = async () => {
    try {
      const grouped = items.reduce((acc, item) => {
        acc[item.type] = acc[item.type] || [];
        acc[item.type].push(item.id);
        return acc;
      }, {} as Record<string, string[]>);

      await Promise.all(
        Object.entries(grouped).map(([type, ids]) =>
          supabase.from(tableMap[type] as any).delete().in('id', ids)
        )
      );
      toast.success('Corbeille vidée');
      setItems([]);
    } catch (e) {
      console.error(e);
      toast.error('Erreur');
    }
  };

  const iconMap: Record<string, React.ElementType> = {
    invoice: FileText, client: Users, product: Package, contract: FileSignature, debt: CreditCard,
  };

  const labelMap: Record<string, string> = {
    invoice: 'Factures', client: 'Clients', product: 'Produits', contract: 'Contrats', debt: 'Dettes',
  };

  const filtered = activeTab === 'all' ? items : items.filter(i => i.type === activeTab);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">Corbeille</h1>
          <p className="text-muted-foreground mt-1 text-sm">{items.length} élément(s) supprimé(s) · Suppression auto après 30 jours</p>
        </div>
        {items.length > 0 && (
          <Button variant="destructive" size="sm" onClick={() => setConfirmAction({ item: items[0], action: 'delete' })}>
            <Trash2 className="w-4 h-4 mr-2" />
            Vider la corbeille
          </Button>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="all">Tout ({items.length})</TabsTrigger>
          {['invoice', 'client', 'product', 'contract', 'debt'].map(type => {
            const count = items.filter(i => i.type === type).length;
            if (count === 0) return null;
            return (
              <TabsTrigger key={type} value={type}>
                {labelMap[type]} ({count})
              </TabsTrigger>
            );
          })}
        </TabsList>

        <TabsContent value={activeTab} className="mt-4">
          {filtered.length === 0 ? (
            <div className="text-center py-16">
              <Trash2 className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
              <p className="text-muted-foreground">La corbeille est vide</p>
            </div>
          ) : (
            <div className="bg-card rounded-xl border shadow-sm divide-y divide-border">
              {filtered.map(item => {
                const Icon = iconMap[item.type];
                return (
                  <div key={item.id} className="flex items-center justify-between p-4 hover:bg-muted/30 transition-colors">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-2 rounded-lg bg-muted">
                        <Icon className="w-4 h-4 text-muted-foreground" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">{item.label}</p>
                        <p className="text-xs text-muted-foreground truncate">{item.subLabel} · Supprimé le {new Date(item.deletedAt).toLocaleDateString('fr-FR')}</p>
                      </div>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <Button variant="ghost" size="icon" onClick={() => handleRestore(item)} title="Restaurer">
                        <RotateCcw className="w-4 h-4 text-primary" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => setConfirmAction({ item, action: 'delete' })} title="Supprimer définitivement">
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <AlertDialog open={!!confirmAction} onOpenChange={() => setConfirmAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-destructive" />
              {confirmAction?.action === 'delete' && confirmAction?.item === items[0] && items.length > 1
                ? 'Vider la corbeille'
                : 'Suppression définitive'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction?.action === 'delete' && confirmAction?.item === items[0] && items.length > 1
                ? 'Tous les éléments de la corbeille seront supprimés définitivement. Cette action est irréversible.'
                : `L'élément "${confirmAction?.item.label}" sera supprimé définitivement. Cette action est irréversible.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (confirmAction?.action === 'delete' && confirmAction?.item === items[0] && items.length > 1) {
                  handleEmptyTrash();
                } else if (confirmAction) {
                  handlePermanentDelete(confirmAction.item);
                }
                setConfirmAction(null);
              }}
            >
              Supprimer définitivement
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
