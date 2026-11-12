import { useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, Edit, Home, Plus, Trash2, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ALL_CURRENCIES } from '@/types/invoice';
import { useFixedCharges } from '@/hooks/useFixedCharges';
import type { Expense } from '@/hooks/useExpenses';
import { addMonths, chargeFromTenantRental, chargesForMonth, monthKey, monthlyResult, MONTH_RE, type FixedCharge } from '@/lib/fixedCharges';
import { useTenantRentals } from '@/hooks/useTenantRentals';

export const CHARGE_CATEGORIES = ['Loyer', 'Salaires', 'Électricité', 'Eau', 'Internet', 'Téléphone', 'Transport', 'Abonnement logiciel', 'Assurance', 'Impôts & taxes', 'Remboursement crédit', 'Autre'];

type Draft = { id?: string; name: string; category: string; amount: number; currency: string; dueDay: number; startMonth: string; endMonth: string; isActive: boolean; notes: string };

const monthLabel = (m: string) => {
  const [y, mo] = m.split('-').map(Number);
  return new Date(y, mo - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
};

interface Props {
  expenses: Expense[];
  invoices: { total: number; currency: string; date: string }[];
  createExpense: (data: Partial<Expense>) => Promise<string | null>;
  deleteExpense: (id: string) => Promise<void>;
  convert: (amount: number, from: any, to: any) => number;
  formatCurrency: (amount: number, currency: any) => string;
  target: string;
  defaultCurrency: string;
  /** Shared charges state from the parent page so totals stay in sync. */
  fixed: ReturnType<typeof useFixedCharges>;
}

export default function FixedChargesPanel({ expenses, invoices, createExpense, deleteExpense, convert, formatCurrency, target, defaultCurrency, fixed }: Props) {
  const { charges, saveCharge, deleteCharge } = fixed;
  const { rentals } = useTenantRentals();
  const today = new Date().toISOString().slice(0, 10);
  const activeRentals = rentals.filter(r => !r.end_date || r.end_date >= today);
  const [month, setMonth] = useState(monthKey(new Date()));
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const rows = useMemo(() => chargesForMonth(charges, expenses, month), [charges, expenses, month]);
  const planned = rows.reduce((s, r) => s + convert(r.charge.amount, r.charge.currency, target), 0);
  const paid = rows.filter(r => r.paid).reduce((s, r) => s + convert(r.paid!.amount, r.paid!.currency, target), 0);
  const remaining = rows.filter(r => !r.paid).reduce((s, r) => s + convert(r.charge.amount, r.charge.currency, target), 0);

  const history = useMemo(() => {
    const current = monthKey(new Date());
    return Array.from({ length: 6 }, (_, i) => addMonths(current, i - 5)).map(m => monthlyResult({ month: m, invoices, expenses, charges, convert, target }));
  }, [invoices, expenses, charges, convert, target]);

  const openNew = () => { setError(null); setDraft({ name: '', category: 'Loyer', amount: 0, currency: defaultCurrency, dueDay: 5, startMonth: monthKey(new Date()), endMonth: '', isActive: true, notes: '' }); };
  const openEdit = (c: FixedCharge) => { setError(null); setDraft({ id: c.id, name: c.name, category: c.category || 'Autre', amount: c.amount, currency: c.currency, dueDay: c.dueDay, startMonth: c.startMonth, endMonth: c.endMonth || '', isActive: c.isActive, notes: c.notes || '' }); };

  const fromRental = (id: string) => {
    const r = rentals.find(x => x.id === id);
    if (!r || !draft) return;
    setError(null);
    setDraft({ ...draft, ...chargeFromTenantRental(r) });
  };
  const rentalAlreadyAdded = (name: string) => charges.some(c => c.name.trim().toLowerCase() === `loyer — ${name}`.trim().toLowerCase());

  const submit = async () => {
    if (!draft) return;
    if (!draft.name.trim()) return setError('Donnez un nom à la charge');
    if (!(draft.amount > 0)) return setError('Le montant doit être supérieur à 0');
    if (!(draft.dueDay >= 1 && draft.dueDay <= 31)) return setError("Le jour d'échéance doit être entre 1 et 31");
    if (!MONTH_RE.test(draft.startMonth)) return setError('Choisissez le mois de début');
    if (draft.endMonth && (!MONTH_RE.test(draft.endMonth) || draft.endMonth < draft.startMonth)) return setError('Le mois de fin doit être après le mois de début');
    const saved = await saveCharge({ id: draft.id, name: draft.name.trim(), category: draft.category, amount: draft.amount, currency: draft.currency, dueDay: Math.round(draft.dueDay), startMonth: draft.startMonth, endMonth: draft.endMonth || null, isActive: draft.isActive, notes: draft.notes.trim() || null });
    if (saved) setDraft(null);
  };

  const markPaid = async (c: FixedCharge, due: Date) => {
    if (expenses.some(e => e.recurringExpenseId === c.id && e.period === month)) return;
    setBusyId(c.id);
    const today = new Date().toISOString().slice(0, 10);
    const dueIso = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, '0')}-${String(due.getDate()).padStart(2, '0')}`;
    await createExpense({
      expenseType: 'business', description: `${c.name} — ${monthLabel(month)}`, category: c.category || 'Charges fixes',
      amount: c.amount, currency: c.currency, expenseDate: month === today.slice(0, 7) ? today : dueIso,
      recurringExpenseId: c.id, period: month, notes: 'Charge fixe mensuelle',
    });
    setBusyId(null);
  };

  const undoPaid = async (expenseId: string) => {
    if (confirm('Annuler ce paiement ? La charge redeviendra « à payer » pour ce mois.')) await deleteExpense(expenseId);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div className="space-y-1">
          <Label htmlFor="charges-month">Mois</Label>
          <Input id="charges-month" type="month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} className="w-48" />
        </div>
        <Button onClick={openNew} className="gap-2"><Plus className="w-4 h-4" /> Nouvelle charge fixe</Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="rounded-xl"><CardContent className="p-4"><p className="text-xs text-muted-foreground">Charges prévues ({monthLabel(month)})</p><p className="text-lg font-bold break-words">{formatCurrency(planned, target)}</p></CardContent></Card>
        <Card className="rounded-xl"><CardContent className="p-4"><p className="text-xs text-muted-foreground">Déjà payées</p><p className="text-lg font-bold text-green-600 break-words">{formatCurrency(paid, target)}</p></CardContent></Card>
        <Card className="rounded-xl"><CardContent className="p-4"><p className="text-xs text-muted-foreground">Reste à payer</p><p className="text-lg font-bold text-destructive break-words">{formatCurrency(remaining, target)}</p></CardContent></Card>
      </div>

      {charges.length === 0 ? (
        <Card className="rounded-xl border-dashed"><CardContent className="py-10 text-center text-muted-foreground space-y-3">
          <CalendarClock className="w-10 h-10 mx-auto opacity-40" />
          <p>Ajoutez vos charges obligatoires de chaque mois : loyer, salaires, électricité, internet…</p>
          <Button variant="outline" onClick={openNew}>Ajouter ma première charge</Button>
        </CardContent></Card>
      ) : (
        <div className="grid gap-2">
          {rows.length === 0 && <p className="text-sm text-muted-foreground">Aucune charge active pour ce mois.</p>}
          {rows.map(({ charge: c, paid: p, dueDate }) => {
            const late = !p && dueDate < new Date(new Date().toDateString());
            return (
              <Card key={c.id} className="rounded-xl border-0 shadow-sm">
                <CardContent className="p-3 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
                  <div className="min-w-0">
                    <p className="font-medium break-words">{c.name}</p>
                    <p className="text-xs text-muted-foreground">{c.category || 'Autre'} · échéance le {dueDate.toLocaleDateString('fr-FR')}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <span className="font-bold whitespace-nowrap">{formatCurrency(c.amount, c.currency)}</span>
                    {p ? <Badge className="bg-green-500/15 text-green-700 border-0">Payée</Badge> : late ? <Badge variant="destructive">En retard</Badge> : <Badge variant="outline">À payer</Badge>}
                    {p
                      ? <Button size="sm" variant="ghost" className="gap-1" onClick={() => p.id && void undoPaid(p.id)}><Undo2 className="w-3 h-3" /> Annuler</Button>
                      : <Button size="sm" className="gap-1" disabled={busyId === c.id} onClick={() => void markPaid(c, dueDate)}><CheckCircle2 className="w-3 h-3" /> Marquer payée</Button>}
                    <Button size="sm" variant="ghost" aria-label={`Modifier ${c.name}`} onClick={() => openEdit(c)}><Edit className="w-4 h-4" /></Button>
                    <Button size="sm" variant="ghost" aria-label={`Supprimer ${c.name}`} className="text-destructive" onClick={() => { if (confirm(`Supprimer la charge « ${c.name} » ? Les paiements déjà enregistrés restent dans vos dépenses.`)) void deleteCharge(c.id); }}><Trash2 className="w-4 h-4" /></Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {charges.filter(c => !c.isActive).length > 0 && (
            <p className="text-xs text-muted-foreground">Charges en pause : {charges.filter(c => !c.isActive).map(c => c.name).join(', ')} — <span className="sr-only">modifier pour réactiver</span>{charges.filter(c => !c.isActive).map(c => <button key={c.id} type="button" className="text-primary hover:underline ml-1" onClick={() => openEdit(c)}>{c.name}</button>)}</p>
          )}
        </div>
      )}

      <Card className="rounded-xl border-0 shadow-md">
        <CardHeader className="pb-2"><CardTitle className="text-base">Bénéfice mois par mois (après charges fixes)</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm min-w-[520px]">
            <thead><tr className="text-left text-muted-foreground"><th className="py-2 font-medium">Mois</th><th className="font-medium text-right">Revenus</th><th className="font-medium text-right">Dépenses</th><th className="font-medium text-right">Charges fixes</th><th className="font-medium text-right">Bénéfice</th></tr></thead>
            <tbody>
              {history.map(r => (
                <tr key={r.month} className="border-t">
                  <td className="py-2 capitalize">{monthLabel(r.month)}</td>
                  <td className="text-right whitespace-nowrap">{formatCurrency(r.revenue, target)}</td>
                  <td className="text-right whitespace-nowrap">{formatCurrency(r.variable, target)}</td>
                  <td className="text-right whitespace-nowrap">{formatCurrency(r.fixed, target)}</td>
                  <td className={`text-right whitespace-nowrap font-semibold ${r.profit >= 0 ? 'text-green-600' : 'text-destructive'}`}>{formatCurrency(r.profit, target)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-muted-foreground mt-2">Une charge payée compte pour le montant réellement payé ; une charge non payée compte pour son montant prévu.</p>
        </CardContent>
      </Card>

      <Dialog open={!!draft} onOpenChange={open => { if (!open) setDraft(null); }}>
        <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
          <DialogHeader><DialogTitle>{draft?.id ? 'Modifier la charge fixe' : 'Nouvelle charge fixe'}</DialogTitle></DialogHeader>
          {draft && (
            <form className="space-y-3" onSubmit={e => { e.preventDefault(); void submit(); }}>
              {!draft.id && activeRentals.length > 0 && (
                <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 space-y-2">
                  <Label className="flex items-center gap-2 text-sm"><Home className="w-4 h-4 text-primary" /> Vous louez un logement ? Remplissez automatiquement</Label>
                  <Select onValueChange={fromRental}>
                    <SelectTrigger aria-label="Choisir mon logement loué"><SelectValue placeholder="Choisir mon logement loué" /></SelectTrigger>
                    <SelectContent>
                      {activeRentals.map(r => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.name} · {Number(r.rent_amount).toLocaleString('fr-FR')} {r.currency}{rentalAlreadyAdded(r.name) ? ' (déjà ajouté)' : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">Le loyer, la devise, le jour d’échéance et la durée du bail sont repris de « Mon logement loué ». Vous pouvez tout modifier.</p>
                </div>
              )}
              <div className="space-y-2"><Label htmlFor="charge-name">Nom *</Label><Input id="charge-name" value={draft.name} placeholder="Ex. Loyer du bureau" onChange={e => setDraft({ ...draft, name: e.target.value })} /></div>
              <div className="space-y-2"><Label>Catégorie</Label>
                <Select value={draft.category} onValueChange={category => setDraft({ ...draft, category })}>
                  <SelectTrigger aria-label="Catégorie"><SelectValue /></SelectTrigger>
                  <SelectContent>{CHARGE_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2"><Label htmlFor="charge-amount">Montant mensuel *</Label><Input id="charge-amount" type="number" min="0" step="any" value={draft.amount || ''} onChange={e => setDraft({ ...draft, amount: Number(e.target.value) })} /></div>
                <div className="space-y-2"><Label>Devise</Label>
                  <Select value={draft.currency} onValueChange={currency => setDraft({ ...draft, currency })}>
                    <SelectTrigger aria-label="Devise"><SelectValue /></SelectTrigger>
                    <SelectContent className="max-h-72">{ALL_CURRENCIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2"><Label htmlFor="charge-day">Jour d'échéance chaque mois (1 à 31)</Label><Input id="charge-day" type="number" min="1" max="31" value={draft.dueDay} onChange={e => setDraft({ ...draft, dueDay: Number(e.target.value) })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2"><Label htmlFor="charge-start">Premier mois *</Label><Input id="charge-start" type="month" value={draft.startMonth} onChange={e => setDraft({ ...draft, startMonth: e.target.value })} /></div>
                <div className="space-y-2"><Label htmlFor="charge-end">Dernier mois (facultatif)</Label><Input id="charge-end" type="month" value={draft.endMonth} onChange={e => setDraft({ ...draft, endMonth: e.target.value })} /></div>
              </div>
              <div className="flex items-center justify-between"><Label htmlFor="charge-active">Charge active</Label><Switch id="charge-active" checked={draft.isActive} onCheckedChange={isActive => setDraft({ ...draft, isActive })} /></div>
              <div className="space-y-2"><Label htmlFor="charge-notes">Notes</Label><Textarea id="charge-notes" rows={2} value={draft.notes} onChange={e => setDraft({ ...draft, notes: e.target.value })} /></div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <div className="flex gap-2 pt-2">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setDraft(null)}>Annuler</Button>
                <Button type="submit" className="flex-1">Enregistrer</Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
