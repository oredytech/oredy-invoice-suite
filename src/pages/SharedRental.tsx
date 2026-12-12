import { Link, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2, CalendarDays, ShieldCheck, UserPlus, LogIn, Home, Wallet } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import SiteHeader from '@/components/public/SiteHeader';
import SiteFooter from '@/components/public/SiteFooter';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { formatMoney, guaranteeSchedule, periodLabel } from '@/lib/rentals';
import { rentalSharePath, safeRentalReturn } from '@/lib/rentalSharing';
import type { TenantRental } from '@/lib/tenantRentals';
import { toast } from 'sonner';

type SharedData = Omit<TenantRental, 'user_id' | 'id'> & { tenant_name: string; status: string; is_claimant: boolean; is_tenant: boolean };
export default function SharedRental() {
  const { token } = useParams();
  const { user, isOnline } = useOfflineAuth();
  const queryClient = useQueryClient();
  const path = rentalSharePath(token || '');
  const valid = !!safeRentalReturn(path);
  const queryKey = ['shared-rental', token, user?.id];
  const { data, error, isLoading } = useQuery({ queryKey, enabled: valid,
    queryFn: async () => { const { data, error } = await supabase.rpc('get_tenant_rental_share', { p_token: token! }); if (error) throw error; return data as unknown as SharedData | null; } });
  const claim = useMutation({ mutationFn: async () => { const { data, error } = await supabase.rpc('request_tenant_rental_claim', { p_token: token! }); if (error) throw error; return data; },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey }); toast.success('Demande envoyée au locataire.'); }, onError: (e: Error) => toast.error(e.message) });
  const rememberReturn = () => { localStorage.setItem('post-auth-redirect', path); };
  const date = (value: string | null | undefined) => value ? new Date(`${value}T12:00:00`).toLocaleDateString('fr-FR') : 'Non renseignée';
  const schedule = data ? guaranteeSchedule(data) : null;
  return <div className="min-h-screen bg-background"><SiteHeader /><main className="mx-auto max-w-3xl px-4 py-10 space-y-5">
    <div className="flex items-center gap-3"><div className="rounded-xl bg-primary/10 p-3"><Building2 className="h-7 w-7 text-primary" /></div><div><p className="text-sm text-muted-foreground">Invitation privée au bailleur</p><h1 className="text-2xl font-bold">Détails de la location</h1></div></div>
    {isLoading && valid && <p role="status">Chargement de la location…</p>}
    {error && <Card><CardContent className="p-5"><p>Impossible de charger la location. Vérifiez votre connexion internet.</p><Button variant="outline" onClick={() => queryClient.invalidateQueries({ queryKey })}>Réessayer</Button></CardContent></Card>}
    {(!valid || (!isLoading && !error && !data)) && <Card><CardContent className="p-5"><h2 className="font-semibold">Lien indisponible</h2><p className="text-sm text-muted-foreground">Ce lien a été désactivé ou remplacé. Demandez un nouveau lien au locataire.</p></CardContent></Card>}
    {data && <>
      <Card><CardContent className="p-5 space-y-4"><h2 className="text-xl font-semibold" data-no-translate>{data.name}</h2><p className="break-words text-muted-foreground" data-no-translate>{data.address || 'Adresse non renseignée'}</p><div className="grid gap-4 sm:grid-cols-2"><div><p className="text-sm text-muted-foreground">Locataire</p><p className="font-medium" data-no-translate>{data.tenant_name}</p></div><div><p className="text-sm text-muted-foreground">Bailleur</p><p className="font-medium" data-no-translate>{data.landlord_name}</p><p className="break-all text-sm" data-no-translate>{data.landlord_phone}</p>{data.landlord_email && <p className="break-all text-sm" data-no-translate>{data.landlord_email}</p>}</div></div></CardContent></Card>
      <div className="grid gap-4 sm:grid-cols-2"><Card><CardContent className="p-5 space-y-2"><h2 className="flex items-center gap-2 font-semibold"><Wallet className="h-5 w-5 text-primary" />Loyer et garantie</h2><p className="text-2xl font-bold" data-no-translate>{formatMoney(data.rent_amount, data.currency)}<span className="text-sm font-normal"> / mois</span></p><p>Jour d’échéance : {data.due_day}</p><p>Garantie : {data.guarantee_months || 0} mois</p><p>Total de garantie : <span data-no-translate>{formatMoney(schedule!.total, data.currency)}</span></p><p>Payé le : {date(data.rent_paid_on)}</p><p>Échéance de garantie : {date(schedule!.dueDate)}</p></CardContent></Card><Card><CardContent className="p-5 space-y-2"><h2 className="flex items-center gap-2 font-semibold"><CalendarDays className="h-5 w-5 text-primary" />Période du bail</h2><p>Début : {date(data.start_date)}</p><p>Fin : {date(data.end_date)}</p>{data.notes && <><p className="text-sm text-muted-foreground">Notes du locataire</p><p className="whitespace-pre-wrap break-words text-sm" data-no-translate>{data.notes}</p></>}</CardContent></Card></div>
      <Card><CardContent className="p-5 space-y-3"><h2 className="font-semibold">Historique communiqué par le locataire</h2><p className="text-sm text-muted-foreground">Les paiements déclarés par le locataire ne sont pas une confirmation bancaire ni une quittance du bailleur.</p>{data.payments?.length ? data.payments.map((p, index) => <div key={index} className="flex flex-wrap justify-between gap-2 border-t pt-3 text-sm"><div><p>{periodLabel(p.period)}</p><p className="text-muted-foreground" data-no-translate>{date(p.paid_at)} · {p.method}</p></div><p className="font-semibold" data-no-translate>{formatMoney(p.amount, p.currency)}</p></div>) : <p className="text-sm">Aucun paiement déclaré.</p>}</CardContent></Card>
      <Card className="border-primary/30"><CardContent className="p-5 space-y-3"><h2 className="flex items-center gap-2 text-lg font-semibold"><ShieldCheck className="h-5 w-5 text-primary" />Vous êtes le bailleur ?</h2>
        {!user ? <><p className="text-sm text-muted-foreground">Créez votre compte puis demandez le rattachement. Après confirmation par le locataire, ce logement et son bail apparaîtront dans votre espace « Gestion locative ».</p><div className="flex flex-wrap gap-2"><Button asChild><Link onClick={rememberReturn} to={`/signup?mode=landlord&retour=${encodeURIComponent(path)}`}><UserPlus className="mr-2 h-4 w-4" />Créer mon compte bailleur</Link></Button><Button asChild variant="outline"><Link onClick={rememberReturn} to={`/login?retour=${encodeURIComponent(path)}`}><LogIn className="mr-2 h-4 w-4" />J’ai déjà un compte</Link></Button></div></>
        : data.is_tenant ? <p className="text-sm">Vous consultez votre lien de partage. Votre bailleur pourra demander le rattachement depuis son propre compte.</p>
        : data.is_claimant && data.status === 'accepted' ? <><p>Le logement et le bail sont dans votre compte.</p><Button asChild><Link to="/rentals"><Home className="mr-2 h-4 w-4" />Voir mes logements</Link></Button></>
        : data.is_claimant && data.status === 'pending' ? <><p>Votre demande attend la confirmation du locataire.</p><Button variant="outline" onClick={() => queryClient.invalidateQueries({ queryKey })}>Vérifier la confirmation</Button></>
        : data.status === 'accepted' || data.status === 'pending' ? <p className="text-sm">Une demande est déjà en cours ou cette location est déjà rattachée. Contactez le locataire.</p>
        : <><p className="text-sm text-muted-foreground">Votre adresse sera montrée au locataire pour qu’il confirme le rattachement à votre compte.</p><Button disabled={claim.isPending || !isOnline || user.isOffline} onClick={() => claim.mutate()}>{claim.isPending ? 'Envoi…' : 'Demander le rattachement à mon compte'}</Button></>}
      </CardContent></Card><p className="text-xs text-muted-foreground">Lien privé : ne le transmettez pas à d’autres personnes. Les données sont renseignées par le locataire.</p>
    </>}
  </main><SiteFooter /></div>;
}