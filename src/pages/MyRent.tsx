import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { formatMoney, overduePeriods, nextDueDate } from '@/lib/rentals';
import { APP_STATUS } from '@/lib/listings';
import { ListingsBrowser } from '@/components/listings/ListingsBrowser';
import { KeyRound } from 'lucide-react';
import { TenantManagedRentals } from '@/components/rentals/TenantManagedRentals';
import { getMetadata, setMetadata } from '@/lib/offlineDatabase';
import { loadLocalFirst, networkSignal } from '@/lib/localFirst';

export default function MyRent() {
  const { user, isOnline } = useOfflineAuth();
  const [leases, setLeases] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [apps, setApps] = useState<any[]>([]);
  const [props, setProps] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!user?.id) return;
    const key = `tenant-portal:${user.id}`;
    await loadLocalFirst({ key,
      readLocal: async () => (await getMetadata(key)) || { leases: [], payments: [], apps: [], props: {} },
      publish: cached => { setLeases(cached.leases); setPayments(cached.payments); setApps(cached.apps); setProps(cached.props); },
      ready: () => setLoading(false),
      refresh: isOnline && !user.isOffline ? async () => {
        const [leaseResult, appResult] = await Promise.all([
          supabase.from('leases').select('*').eq('tenant_user_id', user.id).neq('user_id', user.id).abortSignal(networkSignal()),
          supabase.from('rental_applications').select('*').eq('applicant_id', user.id).order('created_at', { ascending: false }).abortSignal(networkSignal()),
        ]);
        if (leaseResult.error || appResult.error) throw leaseResult.error || appResult.error;
        const ids = (leaseResult.data || []).map(l => l.id);
        const pays = ids.length ? await supabase.from('rent_payments').select('*').in('lease_id', ids).abortSignal(networkSignal()) : { data: [], error: null };
        const listings = await supabase.rpc('get_public_listings').abortSignal(networkSignal());
        if (pays.error || listings.error) throw pays.error || listings.error;
        const names: Record<string, string> = {};
        for (const property of Array.isArray(listings.data) ? listings.data : []) {
          if (property && typeof property === 'object' && !Array.isArray(property) && typeof property.id === 'string' && typeof property.name === 'string') names[property.id] = property.name;
        }
        await setMetadata(key, { leases: leaseResult.data || [], payments: pays.data || [], apps: appResult.data || [], props: names });
      } : undefined,
    });
  };
  useEffect(() => { load(); }, [user?.id]);

  const withdraw = async (id: string) => {
    const { error } = await supabase.from('rental_applications').update({ status: 'withdrawn' }).eq('id', id);
    if (error) return toast.error(error.message);
    toast.success('Candidature retirée'); load();
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold flex items-center gap-2"><KeyRound className="w-6 h-6 text-primary" />Espace locataire</h1>
      <Tabs defaultValue="leases">
        <TabsList className="w-full sm:w-auto overflow-x-auto justify-start">
          <TabsTrigger value="leases">Mon logement</TabsTrigger>
          <TabsTrigger value="search">Trouver un logement</TabsTrigger>
          <TabsTrigger value="apps">Mes candidatures{apps.length ? ` (${apps.length})` : ''}</TabsTrigger>
        </TabsList>

        <TabsContent value="leases" className="space-y-3 mt-4">
          <TenantManagedRentals />
          {leases.length > 0 && <h2 className="font-semibold">Baux enregistrés par mes bailleurs</h2>}
          {loading ? <p className="text-muted-foreground">Chargement…</p> : !leases.length ? (
            <p className="text-xs text-muted-foreground">Votre bailleur utilise FACELECT ? Ouvrez le lien de votre espace locataire reçu par email, puis touchez « Ajouter à mon espace » pour retrouver votre bail ici.</p>
          ) : leases.map((l) => {
            const paid = payments.filter((p) => p.lease_id === l.id).map((p) => p.period);
            const overdue = overduePeriods(l, paid);
            const last = payments.filter((p) => p.lease_id === l.id).sort((a, b) => b.paid_at.localeCompare(a.paid_at)).slice(0, 3);
            return (
              <Card key={l.id} className="rounded-xl"><CardContent className="p-4 space-y-2">
                <div className="flex justify-between gap-2 flex-wrap">
                  <div className="font-semibold">{formatMoney(l.rent_amount, l.currency)} / mois</div>
                  {overdue.length ? <Badge variant="destructive">{overdue.length} mois en retard</Badge> : <Badge variant="secondary">À jour</Badge>}
                </div>
                <div className="text-sm text-muted-foreground">Prochaine échéance : {nextDueDate(l, paid).toLocaleDateString('fr-FR')} · Bail {l.tenant_signed_at ? 'signé' : 'à signer'}</div>
                {last.length > 0 && <div className="text-xs text-muted-foreground">Derniers paiements : {last.map((p) => `${p.period} (${formatMoney(p.amount, p.currency)})`).join(' · ')}</div>}
                <Button asChild className="rounded-xl"><Link to={`/loyer/${l.public_token}`}>Payer, signer, quittances</Link></Button>
              </CardContent></Card>
            );
          })}
        </TabsContent>

        <TabsContent value="search" className="mt-4"><ListingsBrowser /></TabsContent>

        <TabsContent value="apps" className="space-y-2 mt-4">
          {!apps.length ? <p className="text-sm text-muted-foreground">Vous n'avez encore postulé à aucun logement.</p> : apps.map((a) => (
            <Card key={a.id} className="rounded-xl"><CardContent className="p-4 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <Link to={`/logements/${a.property_id}`} className="font-medium hover:underline">{props[a.property_id] || 'Logement (plus publié)'}</Link>
                <div className="text-xs text-muted-foreground">Envoyée le {new Date(a.created_at).toLocaleDateString('fr-FR')}</div>
                {a.status === 'accepted' && <div className="text-xs text-primary mt-1">Le bailleur va vous contacter et créer votre bail.</div>}
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={APP_STATUS[a.status]?.variant}>{APP_STATUS[a.status]?.label || a.status}</Badge>
                {a.status === 'pending' && <Button size="sm" variant="ghost" onClick={() => withdraw(a.id)}>Retirer</Button>}
              </div>
            </CardContent></Card>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}
