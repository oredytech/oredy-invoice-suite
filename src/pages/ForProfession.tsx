import { Link, useParams, Navigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { CheckCircle2 } from 'lucide-react';
import { PublicHeader } from '@/components/listings/PublicHeader';

const PAGES: Record<string, { title: string; subtitle: string; mode: string; points: string[] }> = {
  bailleurs: {
    title: 'Encaissez vos loyers sans courir après vos locataires',
    subtitle: 'FACELECT gère vos biens, vos baux et vos loyers, même si vos locataires n’utilisent pas l’application.',
    mode: 'landlord',
    points: ['Rappels automatiques avant l’échéance et en cas de retard', 'Paiement du loyer par Mobile Money', 'Quittances, contrats de bail et états des lieux', 'Publication de vos logements à louer'],
  },
  ecoles: {
    title: 'Gérez votre école simplement',
    subtitle: 'Élèves, classes, frais scolaires et bulletins au même endroit, même sans connexion.',
    mode: 'school',
    points: ['Inscriptions en ligne avec documents', 'Suivi des frais et reçus', 'Notes et bulletins', 'Annonces aux parents'],
  },
  commercants: {
    title: 'Vos factures en 1 minute, payées par Mobile Money',
    subtitle: 'Créez, envoyez sur WhatsApp et encaissez, même hors ligne.',
    mode: 'billing',
    points: ['Factures, devis, reçus en 4 langues', 'Lien de paiement Mobile Money', 'Stock, dettes et dépenses suivis', 'Rappels automatiques des impayés'],
  },
};

export default function ForProfession() {
  const { metier = '' } = useParams();
  const page = PAGES[metier];
  if (!page) return <Navigate to="/welcome" replace />;
  return (
    <div className="min-h-screen bg-background">
      <PublicHeader />
      <section className="bg-facelect-gradient text-primary-foreground px-4 py-16 text-center">
        <h1 className="text-3xl md:text-5xl font-bold max-w-3xl mx-auto">{page.title}</h1>
        <p className="mt-4 text-lg opacity-90 max-w-2xl mx-auto">{page.subtitle}</p>
        <Button asChild size="lg" variant="secondary" className="mt-8 rounded-xl">
          <Link to={`/signup?mode=${page.mode}`}>Commencer gratuitement</Link>
        </Button>
      </section>
      <section className="max-w-3xl mx-auto px-4 py-12 grid sm:grid-cols-2 gap-4">
        {page.points.map((p) => (
          <div key={p} className="flex gap-3 rounded-xl border p-4 bg-card">
            <CheckCircle2 className="h-5 w-5 text-primary shrink-0" /><span>{p}</span>
          </div>
        ))}
      </section>
      <div className="text-center pb-12 text-sm text-muted-foreground space-x-4">
        {Object.keys(PAGES).filter((k) => k !== metier).map((k) => (
          <Link key={k} to={`/pour/${k}`} className="underline">FACELECT pour les {k}</Link>
        ))}
      </div>
    </div>
  );
}
