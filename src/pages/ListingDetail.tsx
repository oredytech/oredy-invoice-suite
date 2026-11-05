import { SiteFooter } from '@/components/public/SiteFooter';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BedDouble, CalendarDays, Home, MapPin, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { PublicHeader } from '@/components/listings/PublicHeader';
import { fetchListings, APP_STATUS, type Listing } from '@/lib/listings';
import { formatMoney } from '@/lib/rentals';

export default function ListingDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useOfflineAuth();
  const [l, setL] = useState<Listing | null | undefined>(undefined);
  const [photo, setPhoto] = useState(0);
  const [existing, setExisting] = useState<any>(null);
  const [form, setForm] = useState({ name: '', phone: '', message: '' });
  const [sending, setSending] = useState(false);

  useEffect(() => { fetchListings().then((all) => setL(all.find((x) => x.id === id) || null)).catch(() => setL(null)); }, [id]);
  useEffect(() => { if (l) document.title = `${l.name} — Logement à louer`; }, [l]);
  useEffect(() => {
    if (!user || !id) return;
    supabase.from('rental_applications').select('*').eq('property_id', id).eq('applicant_id', user.id).maybeSingle().then(({ data }) => setExisting(data));
  }, [user?.id, id]);

  const needAccount = (path: string) => { localStorage.setItem('post-auth-redirect', `/logements/${id}`); navigate(path); };

  const apply = async () => {
    if (!user || !l) return;
    if (!form.name.trim() || !form.phone.trim()) return toast.error('Nom et téléphone requis');
    setSending(true);
    const { data, error } = await supabase.from('rental_applications').insert({
      property_id: l.id, owner_id: user.id, applicant_id: user.id, applicant_name: form.name.trim(),
      applicant_email: user.email || '', applicant_phone: form.phone.trim(), message: form.message.trim() || null,
    }).select().single();
    setSending(false);
    if (error) return toast.error(error.message);
    setExisting(data); toast.success('Candidature envoyée au bailleur');
  };

  if (l === undefined) return <div className="min-h-screen bg-background"><PublicHeader /><p className="p-8 text-muted-foreground">Chargement…</p></div>;
  if (!l) return <div className="min-h-screen bg-background"><PublicHeader /><div className="p-8 text-center space-y-3"><h1 className="text-xl font-bold">Logement introuvable</h1><p className="text-muted-foreground">Il a peut-être déjà été loué.</p><Link to="/logements"><Button className="rounded-xl">Voir les logements</Button></Link></div></div>;

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader />
      <main className="container mx-auto px-4 py-6 max-w-5xl">
        <Link to="/logements" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary mb-4"><ArrowLeft className="w-4 h-4" />Tous les logements</Link>
        <div className="grid lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3 space-y-3">
            <div className="aspect-[4/3] rounded-xl overflow-hidden bg-muted">
              {l.photos?.length ? <img src={l.photos[photo]} alt={l.name} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-muted-foreground"><Home className="w-12 h-12" /></div>}
            </div>
            {l.photos?.length > 1 && <div className="flex gap-2 overflow-x-auto">{l.photos.map((p, i) => (
              <button key={p} onClick={() => setPhoto(i)} className={`w-20 h-16 rounded-lg overflow-hidden border-2 shrink-0 ${i === photo ? 'border-primary' : 'border-transparent'}`}><img src={p} alt="" className="w-full h-full object-cover" /></button>
            ))}</div>}
            <div>
              <Badge className="capitalize mb-2">{l.property_type}</Badge>
              <h1 className="text-2xl md:text-3xl font-bold">{l.name}</h1>
              <p className="text-muted-foreground flex items-center gap-1 mt-1"><MapPin className="w-4 h-4" />{[l.address, l.city].filter(Boolean).join(', ') || 'Adresse communiquée au candidat retenu'}</p>
            </div>
            <div className="flex flex-wrap gap-4 text-sm">
              {l.bedrooms ? <span className="flex items-center gap-1"><BedDouble className="w-4 h-4 text-primary" />{l.bedrooms} chambre(s)</span> : null}
              {l.available_from && <span className="flex items-center gap-1"><CalendarDays className="w-4 h-4 text-primary" />Disponible le {new Date(l.available_from).toLocaleDateString('fr-FR')}</span>}
              <span className="flex items-center gap-1"><User className="w-4 h-4 text-primary" />{l.landlord}</span>
            </div>
            {l.description && <p className="whitespace-pre-line text-sm leading-relaxed">{l.description}</p>}
          </div>

          <aside className="lg:col-span-2">
            <div className="rounded-xl border bg-card p-5 space-y-4 lg:sticky lg:top-20">
              <div><div className="text-2xl font-bold text-primary break-all">{formatMoney(l.rent, l.currency)}</div><div className="text-sm text-muted-foreground">par mois · paiement possible par Mobile Money</div></div>
              {!user ? (
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">Créez un compte gratuit pour postuler à ce logement.</p>
                  <Button className="w-full rounded-xl" onClick={() => needAccount('/signup?mode=tenant')}>Créer un compte et postuler</Button>
                  <Button variant="outline" className="w-full rounded-xl" onClick={() => needAccount('/login')}>J'ai déjà un compte</Button>
                </div>
              ) : existing ? (
                <div className="space-y-2">
                  <p className="text-sm">Votre candidature : <Badge variant={APP_STATUS[existing.status]?.variant}>{APP_STATUS[existing.status]?.label}</Badge></p>
                  <Link to="/mon-loyer"><Button variant="outline" className="w-full rounded-xl">Suivre mes candidatures</Button></Link>
                </div>
              ) : (
                <div className="space-y-3">
                  <h2 className="font-semibold">Postuler</h2>
                  <div><Label>Nom complet *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                  <div><Label>Téléphone *</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+243…" /></div>
                  <div><Label>Message au bailleur</Label><Textarea value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Présentez-vous, votre emploi, date d'entrée souhaitée…" /></div>
                  <Button className="w-full rounded-xl" disabled={sending} onClick={apply}>{sending ? 'Envoi…' : 'Envoyer ma candidature'}</Button>
                </div>
              )}
            </div>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
