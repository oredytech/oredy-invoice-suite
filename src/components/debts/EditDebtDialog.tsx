import { useEffect, useState } from 'react';
import { History, Pencil } from 'lucide-react';
import { Debt, recomputeDebt } from '@/hooks/useDebts';
import { DebtHistoryList, useDebtHistory } from './DebtHistory';
import { ALL_CURRENCIES } from '@/types/invoice';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function EditDebtDialog({ debt, open, onOpenChange, onSave, initialTab = 'edit' }: {
  debt: Debt | null; open: boolean; onOpenChange: (o: boolean) => void;
  initialTab?: 'edit' | 'history';
  onSave: (id: string, data: Partial<Debt>) => Promise<boolean>;
}) {
  const [form, setForm] = useState<Partial<Debt>>({});
  const { history, reloadHistory } = useDebtHistory(debt, open);
  const [tab, setTab] = useState(initialTab);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (debt && open) { setForm({ ...debt }); setTab(initialTab); }
  }, [debt, open, initialTab]);

  if (!debt) return null;
  const isPayable = debt.direction === 'payable';
  const set = (k: keyof Debt, v: any) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    const total = Number(form.totalAmount) || 0;
    const paid = Math.min(Number(form.paidAmount) || 0, total);
    const patch: Partial<Debt> = {
      clientName: form.clientName, creditorName: form.creditorName, totalAmount: total, paidAmount: paid,
      currency: form.currency, dueDate: form.dueDate, notes: form.notes ?? '', clientWhatsapp: form.clientWhatsapp,
      clientEmail: form.clientEmail, productService: form.productService,
      ...recomputeDebt(total, paid, form.dueDate || debt.dueDate),
    };
    setSaving(true);
    const ok = await onSave(debt.id, patch);
    setSaving(false);
    if (ok) reloadHistory();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">{tab === 'history' ? <History className="w-4 h-4" /> : <Pencil className="w-4 h-4" />} {tab === 'history' ? 'Historique' : 'Modifier la dette'}</DialogTitle>
        </DialogHeader>
        <Tabs value={tab} onValueChange={value => setTab(value === 'history' ? 'history' : 'edit')}>
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="edit">Modifier</TabsTrigger>
            <TabsTrigger value="history" className="gap-1"><History className="w-3 h-3" /> Historique ({history.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="edit" className="space-y-3 pt-2">
            <div><Label>{isPayable ? 'Créancier (à qui je dois)' : 'Client'}</Label>
              <Input value={(isPayable ? form.creditorName ?? form.clientName : form.clientName) || ''}
                onChange={(e) => isPayable ? (set('creditorName', e.target.value), set('clientName', e.target.value)) : set('clientName', e.target.value)} /></div>
            <div><Label>Produit / service</Label><Input value={form.productService || ''} onChange={(e) => set('productService', e.target.value)} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Montant total</Label><Input type="number" min={0} value={form.totalAmount ?? 0} onChange={(e) => set('totalAmount', Number(e.target.value))} /></div>
              <div><Label>Déjà payé</Label><Input type="number" min={0} value={form.paidAmount ?? 0} onChange={(e) => set('paidAmount', Number(e.target.value))} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Devise</Label>
                <Select value={form.currency} onValueChange={(v) => set('currency', v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent className="max-h-64">{ALL_CURRENCIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select></div>
              <div><Label>Échéance</Label><Input type="date" value={form.dueDate || ''} onChange={(e) => set('dueDate', e.target.value)} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>WhatsApp</Label><Input value={form.clientWhatsapp || ''} onChange={(e) => set('clientWhatsapp', e.target.value)} /></div>
              <div><Label>Email</Label><Input type="email" value={form.clientEmail || ''} onChange={(e) => set('clientEmail', e.target.value)} /></div>
            </div>
            <div><Label>Notes</Label><Textarea value={form.notes || ''} onChange={(e) => set('notes', e.target.value)} /></div>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" onClick={() => onOpenChange(false)}>Fermer</Button>
              <Button onClick={save} disabled={saving || !(form.clientName || form.creditorName) || !form.dueDate}>Enregistrer</Button>
            </div>
          </TabsContent>

          <TabsContent value="history" className="pt-2">
            <DebtHistoryList history={history} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
