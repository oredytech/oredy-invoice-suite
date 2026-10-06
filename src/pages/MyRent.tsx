import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatMoney, overduePeriods, nextDueDate } from '@/lib/rentals';
import { KeyRound } from 'lucide-react';

export default function MyRent() {
  const { user } = useOfflineAuth();
  const [leases, setLeases] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.email) return;
    (async () => {
      // RLS returns only leases where tenant_email matches the signed-in account
      const { data } = await supabase.from('leases').select('*').ilike('tenant_email', user.email).neq('user_id', user.id);
      const ids = (data || []).map((l) => l.id);
      const { data: pays } = ids.length ? await supabase.from('rent_payments').select('*').in('lease_id', ids) : { data: [] };
      setLeases(data || []); setPayments(pays || []); setLoading(false);
    })();
  }, [user?.email]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold flex items-center gap-2"><KeyRound className="w-6 h-6 text-primary" />Mon loyer</h1>
      <p className="text-sm text-muted-foreground">Les logements que vous louez, liés à votre email ({user?.email}).</p>
      {loading ? <p className="text-muted-foreground">Chargement…</p> : !leases.length ? (
        <Card className="rounded-xl"><CardContent className="p-6 text-sm text-muted-foreground">Aucun bail trouvé. Demandez à votre bailleur d'enregistrer votre email sur votre bail.</CardContent></Card>
      ) : leases.map((l) => {
        const paid = payments.filter((p) => p.lease_id === l.id).map((p) => p.period);
        const overdue = overduePeriods(l, paid);
        return (
          <Card key={l.id} className="rounded-xl"><CardContent className="p-4 space-y-2">
            <div className="flex justify-between gap-2 flex-wrap">
              <div className="font-semibold">{formatMoney(l.rent_amount, l.currency)} / mois</div>
              {overdue.length ? <Badge variant="destructive">{overdue.length} mois en retard</Badge> : <Badge variant="secondary">À jour</Badge>}
            </div>
            <div className="text-sm text-muted-foreground">Prochaine échéance : {nextDueDate(l, paid).toLocaleDateString('fr-FR')}</div>
            <Button asChild className="rounded-xl"><Link to={`/loyer/${l.public_token}`}>Payer, signer, quittances</Link></Button>
          </CardContent></Card>
        );
      })}
    </div>
  );
}
