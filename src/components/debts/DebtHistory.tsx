import { useEffect, useState } from 'react';
import type { Debt } from '@/hooks/useDebts';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { supabase } from '@/integrations/supabase/client';
import { loadLocalFirst, networkSignal } from '@/lib/localFirst';
import { cacheDebtHistory, getDebtHistoryOffline } from '@/lib/offlineDatabase';
import type { DebtHistoryRow } from '@/lib/debtHistory';

const LABELS: Record<string, string> = {
  clientName: 'Nom', creditorName: 'Créancier', totalAmount: 'Montant total', paidAmount: 'Montant payé',
  remainingAmount: 'Reste à payer', currency: 'Devise', dueDate: 'Échéance', status: 'Statut', notes: 'Notes',
  clientWhatsapp: 'WhatsApp', clientEmail: 'Email', productService: 'Produit / service',
};
const STATUS: Record<string, string> = { pending: 'En attente', partial: 'Partiel', paid: 'Payée', overdue: 'En retard' };
const fmt = (key: string, value: unknown) => value == null || value === '' ? '—' : key === 'status' ? STATUS[String(value)] || String(value) : String(value);

export function useDebtHistory(debt: Debt | null, open: boolean) {
  const { isOnline, user } = useOfflineAuth();
  const [history, setHistory] = useState<DebtHistoryRow[]>([]);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!debt || !open || debt.userId !== user?.id) return;
    let active = true;
    setHistory([]);
    void loadLocalFirst({
      key: `history:${debt.userId}:${debt.id}:${revision}`,
      readLocal: () => getDebtHistoryOffline(debt.userId, debt.id),
      publish: rows => { if (active) setHistory(rows); },
      ready: () => undefined,
      refresh: isOnline && !user.isOffline ? async () => {
        const { data, error } = await supabase.from('debt_history').select('*').eq('debt_id', debt.id).eq('user_id', debt.userId).order('created_at', { ascending: false }).abortSignal(networkSignal());
        if (error) throw error;
        await cacheDebtHistory(debt.userId, debt.id, (data || []) as unknown as DebtHistoryRow[]);
      } : undefined,
    }).catch(() => undefined);
    return () => { active = false; };
  }, [debt?.id, debt?.updatedAt, open, isOnline, user?.id, user?.isOffline, revision]);
  return { history, reloadHistory: () => setRevision(value => value + 1) };
}

export function DebtHistoryList({ history }: { history: DebtHistoryRow[] }) {
  if (!history.length) return <p className="text-sm text-muted-foreground text-center py-6">Aucune modification enregistrée.</p>;
  return <ol className="space-y-3">
    {history.map(row => {
      const added = row.changes.addedAmount?.to;
      const catalog = row.changes.catalogItem?.to;
      const isAddition = added != null || catalog != null;
      const description = row.changes.description?.to;
      const hidden = ['addedAmount', 'additionCurrency', 'description', 'catalogItem'];
      return <li key={row.id} className="rounded-xl border p-3 text-sm space-y-2">
        <div className="flex flex-wrap justify-between gap-1 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{isAddition ? 'Montant ajouté' : row.action === 'payment' ? 'Paiement enregistré' : 'Modification'}</span>
          <span>{new Date(row.created_at).toLocaleString('fr-FR')}</span>
        </div>
        {added != null && <p className="font-semibold text-primary" data-no-translate>+ {String(added)} {String(row.changes.additionCurrency?.to || '')}</p>}
        {description != null && <p className="whitespace-pre-wrap break-words" data-no-translate>{String(description)}</p>}
        <ul className="space-y-1">
          {Object.entries(row.changes).filter(([key]) => !hidden.includes(key)).map(([key, change]) => <li key={key} className="break-words">
            <span className="text-muted-foreground">{LABELS[key] || key} : </span>
            <span className="line-through text-muted-foreground" data-no-translate={key !== 'status'}>{fmt(key, change.from)}</span> → <span className="font-medium" data-no-translate={key !== 'status'}>{fmt(key, change.to)}</span>
          </li>)}
        </ul>
      </li>;
    })}
  </ol>;
}
