import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PackagePlus, CheckCircle2, Mail, LineChart } from 'lucide-react';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { SiteHeader } from '@/components/public/SiteHeader';
import { SiteFooter } from '@/components/public/SiteFooter';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export const SUPPLIER_INVITE_KEY = 'facelect-supplier-invite';

/** Public landing of the supplier invitation email. */
export default function SupplierJoin() {
  const { user, loading } = useOfflineAuth();
  const navigate = useNavigate();

  // Keep the personal invitation code from the email until the supplier is signed in.
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('code');
    if (code && /^[0-9a-f-]{36}$/i.test(code)) localStorage.setItem(SUPPLIER_INVITE_KEY, code);
  }, []);

  useEffect(() => {
    if (!loading && user) navigate('/fournisseur', { replace: true });
  }, [user, loading, navigate]);

  const remember = () => localStorage.setItem('post-auth-redirect', '/fournisseur');
  const steps = [
    { icon: PackagePlus, t: 'Vous déposez vos produits', d: 'Nom, quantité et prix : en quelques secondes depuis votre téléphone.' },
    { icon: CheckCircle2, t: 'La boutique valide la réception', d: 'Vos produits entrent dans son stock seulement après vérification.' },
    { icon: LineChart, t: 'Vous suivez vos ventes', d: 'Reçus, vendus, restants : tout est visible à tout moment.' },
    { icon: Mail, t: 'Un résumé chaque jour', d: 'Un email récapitule vos produits vendus les jours où il y a des ventes.' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />
      <main className="flex-1 container mx-auto max-w-3xl px-4 py-10 space-y-8">
        <div className="text-center space-y-3">
          <h1 className="text-3xl font-bold">Espace fournisseur FACELECT</h1>
          <p className="text-muted-foreground">Une boutique vous a invité à déposer vos produits. Créez votre compte avec <strong>l’adresse email qui a reçu l’invitation</strong> : vous serez relié automatiquement.</p>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          {steps.map(s => (
            <Card key={s.t} className="rounded-xl"><CardContent className="p-4 flex gap-3">
              <s.icon className="w-6 h-6 text-primary shrink-0" />
              <div><h2 className="font-semibold">{s.t}</h2><p className="text-sm text-muted-foreground">{s.d}</p></div>
            </CardContent></Card>
          ))}
        </div>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button asChild size="lg" onClick={remember}><Link to="/signup?mode=supplier">Créer mon compte fournisseur</Link></Button>
          <Button asChild size="lg" variant="outline" onClick={remember}><Link to="/login">J’ai déjà un compte</Link></Button>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
