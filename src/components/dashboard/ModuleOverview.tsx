import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { navigationGroups, NavigationItem } from '@/config/navigation';
import { usePermissions } from '@/hooks/usePermissions';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { useSubscriptions } from '@/hooks/useSubscriptions';
import { useProducts } from '@/hooks/useProducts';
import { useContracts } from '@/hooks/useContracts';
import { useDebts } from '@/hooks/useDebts';
import { useTeamMembers } from '@/hooks/useTeamMembers';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';

function SubscriptionsSummary() {
  const { subscriptions, loading } = useSubscriptions();
  const today = new Date().toISOString().slice(0, 10);
  const active = subscriptions.filter(s => s.isActive);
  return <p>{loading ? 'Chargement…' : `${active.length} abonnement(s) actif(s) · ${active.filter(s => s.nextDueDate <= today).length} à renouveler`}</p>;
}
function StockSummary() {
  const { products, loading, getLowStockProducts } = useProducts();
  return <p>{loading ? 'Chargement…' : `${products.filter(p => p.isActive).length} produit(s) · ${getLowStockProducts().length} alerte(s) de stock`}</p>;
}
function ContractsSummary() {
  const { contracts, loading } = useContracts();
  return <p>{loading ? 'Chargement…' : `${contracts.length} contrat(s) · ${contracts.filter(c => c.status === 'pending').length} en attente`}</p>;
}
function DebtsSummary({ money }: { money: (amount: number, currency: string) => string }) {
  const { debts, loading } = useDebts();
  const open = debts.filter(d => d.status !== 'paid');
  const byCurrency = (direction: string) => {
    const totals: Record<string, number> = {};
    open.filter(d => (d.direction || 'receivable') === direction).forEach(d => { totals[d.currency] = (totals[d.currency] || 0) + d.remainingAmount; });
    return Object.entries(totals).map(([c, a]) => money(a, c)).join(' · ') || '0';
  };
  return loading ? <p>Chargement…</p> : <><p>On me doit : {byCurrency('receivable')}</p><p>Je dois : {byCurrency('payable')}</p></>;
}
function TeamSummary() {
  const { members, loading } = useTeamMembers();
  return <p>{loading ? 'Chargement…' : `${members.filter(m => m.isActive).length} membre(s) actif(s)`}</p>;
}

type RemoteCounts = { properties: number; leases: number; transfers: number; pendingTransfers: number; students: number; classes: number };
function RemoteSummary({ kind }: { kind: 'rentals' | 'transfers' | 'school' }) {
  const { user, isOnline } = useOfflineAuth();
  const [counts, setCounts] = useState<Partial<RemoteCounts> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!user?.id) return;
    let alive = true;
    const key = `facelect-dashboard-${user.id}-${kind}`;
    setCounts(null); setFailed(false);
    try { const cached = localStorage.getItem(key); if (cached) setCounts(JSON.parse(cached)); } catch { /* optional cache */ }
    if (!isOnline || user.isOffline) return;
    const run = async () => {
      let data: Partial<RemoteCounts>;
      if (kind === 'rentals') {
        const [properties, leases] = await Promise.all([
          supabase.from('properties').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
          supabase.from('leases').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('status', 'active'),
        ]);
        if (properties.error || leases.error) throw new Error('Chargement indisponible');
        data = { properties: properties.count || 0, leases: leases.count || 0 };
      } else if (kind === 'transfers') {
        const [all, pending] = await Promise.all([
          supabase.from('money_transfers').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
          supabase.from('money_transfers').select('id', { count: 'exact', head: true }).eq('user_id', user.id).in('status', ['pending', 'processing']),
        ]);
        if (all.error || pending.error) throw new Error('Chargement indisponible');
        data = { transfers: all.count || 0, pendingTransfers: pending.count || 0 };
      } else {
        const [students, classes] = await Promise.all([
          supabase.from('students').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
          supabase.from('classes').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
        ]);
        if (students.error || classes.error) throw new Error('Chargement indisponible');
        data = { students: students.count || 0, classes: classes.count || 0 };
      }
      if (!alive) return;
      setCounts(data);
      try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* optional cache */ }
    };
    run().catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [user?.id, user?.isOffline, isOnline, kind]);
  if (!counts) return <p>{failed ? 'Résumé indisponible' : isOnline ? 'Chargement…' : 'Résumé non disponible hors ligne'}</p>;
  return <p>
    {kind === 'rentals' ? `${counts.properties} bien(s) · ${counts.leases} bail(s) actif(s)`
      : kind === 'school' ? `${counts.students} élève(s) · ${counts.classes} classe(s)`
      : `${counts.transfers} transfert(s) · ${counts.pendingTransfers} en cours`}
    {!isOnline && <span className="block">Dernier résumé enregistré</span>}
  </p>;
}

export default function ModuleOverview({ documents, clients, expenses, money }: {
  documents: number; clients: number; expenses: number; money: (amount: number, currency: string) => string;
}) {
  const { isNavVisible, canAccess, sectorConfig } = usePermissions();
  const visible = (item: NavigationItem) => (item.path === '/dashboard' || isNavVisible(item.path)) && (!item.feature || canAccess(item.feature));
  const groups = navigationGroups.filter(g => g.label !== 'Vue d’ensemble').map(g => ({ ...g, items: g.items.filter(visible) })).filter(g => g.items.length);
  return <section className="space-y-4" aria-labelledby="activity-overview">
    <div className="flex items-center justify-between gap-3">
      <h2 id="activity-overview" className="text-xl font-semibold">Toutes vos activités</h2>
      {canAccess('reports') && <Button asChild variant="outline" size="sm"><Link to="/reports">Rapports <ArrowUpRight className="ml-2 h-4 w-4" /></Link></Button>}
    </div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {groups.map(group => {
        const Icon = group.items[0]?.icon;
        const has = (path: string) => group.items.some(i => i.path === path);
        return <article key={group.label} className="min-w-0 rounded-xl border bg-card text-card-foreground p-4 sm:p-5 space-y-3">
          <h3 className="flex items-center gap-2 font-semibold">{Icon && <Icon className="h-5 w-5 text-primary shrink-0" />}{group.label}</h3>
          <div className="text-sm text-muted-foreground space-y-1 break-words">
            {has('/history') && <p>{documents} document(s) créé(s)</p>}
            {has('/clients') && <p>{clients} {sectorConfig.clientLabel.toLowerCase()}</p>}
            {has('/subscriptions') && <SubscriptionsSummary />}
            {has('/stock') && <StockSummary />}
            {has('/debts') && <DebtsSummary money={money} />}
            {has('/expenses') && <p>{expenses} dépense(s) enregistrée(s)</p>}
            {has('/transfert') && <RemoteSummary kind="transfers" />}
            {has('/rentals') && <RemoteSummary kind="rentals" />}
            {has('/contracts') && <ContractsSummary />}
            {has('/school') && <RemoteSummary kind="school" />}
            {has('/team') && <TeamSummary />}
          </div>
          <div className="flex flex-col gap-1 border-t pt-2">
            {group.items.map(item => <Button key={item.path} asChild variant="ghost" className="h-auto min-h-9 justify-between gap-2 px-2 py-2 text-sm">
              <Link to={item.path}><span className="whitespace-normal text-left">{item.path === '/clients' ? sectorConfig.clientLabel : item.label}</span><ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" /></Link>
            </Button>)}
          </div>
        </article>;
      })}
    </div>
  </section>;
}