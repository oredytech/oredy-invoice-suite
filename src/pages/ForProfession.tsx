import { SiteFooter } from '@/components/public/SiteFooter';
import { Link, useParams, Navigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { CheckCircle2, Lightbulb, Quote } from 'lucide-react';
import { PublicHeader } from '@/components/listings/PublicHeader';

const PAGES: Record<string, { title: string; subtitle: string; mode: string; points: string[]; tips: string[]; testimonials: { name: string; role: string; text: string }[] }> = {
  bailleurs: {
    title: 'Encaissez vos loyers sans courir après vos locataires',
    subtitle: 'FACELECT gère vos biens, vos baux et vos loyers, même si vos locataires n’utilisent pas l’application.',
    mode: 'landlord',
    points: ['Rappels automatiques avant l’échéance et en cas de retard', 'Paiement du loyer par Mobile Money', 'Quittances, contrats de bail et états des lieux', 'Publication de vos logements à louer'],
    tips: ['Ajoutez le numéro WhatsApp de chaque locataire pour les rappels', 'Fixez la garantie en mois : la date de fin se calcule seule', 'Faites un état des lieux photo à l’entrée et à la sortie'],
    testimonials: [{ name: 'Jean-Pierre K.', role: 'Bailleur, 6 appartements', text: 'Mes locataires paient par Mobile Money et je ne relance plus personne.' }, { name: 'Mireille T.', role: 'Propriétaire, 2 maisons', text: 'Les quittances partent toutes seules, c’est un vrai gain de temps.' }],
  },
  ecoles: {
    title: 'Gérez votre école simplement',
    subtitle: 'Élèves, classes, frais scolaires et bulletins au même endroit, même sans connexion.',
    mode: 'school',
    points: ['Inscriptions en ligne avec documents', 'Suivi des frais et reçus', 'Notes et bulletins', 'Annonces aux parents'],
    tips: ['Ouvrez l’inscription en ligne avant la rentrée', 'Envoyez les rappels de frais par WhatsApp aux parents', 'Préparez les bulletins à partir des notes saisies'],
    testimonials: [{ name: 'Sœur Agnès M.', role: 'Directrice d’école primaire', text: 'Nous savons enfin qui a payé ses frais, classe par classe.' }, { name: 'Patrick L.', role: 'Préfet des études', text: 'Les bulletins sont prêts en quelques minutes.' }],
  },
  commercants: {
    title: 'Vos factures en 1 minute, payées par Mobile Money',
    subtitle: 'Créez, envoyez sur WhatsApp et encaissez, même hors ligne.',
    mode: 'billing',
    points: ['Factures, devis, reçus en 4 langues', 'Lien de paiement Mobile Money', 'Stock, dettes et dépenses suivis', 'Rappels automatiques des impayés'],
    tips: ['Ajoutez votre logo et vos identifiants fiscaux une seule fois', 'Envoyez la facture avec le lien de paiement sur WhatsApp', 'Notez vos ventes à crédit dans Dettes pour ne rien oublier'],
    testimonials: [{ name: 'Aline N.', role: 'Boutique de cosmétiques', text: 'Mes clients paient dès qu’ils reçoivent la facture sur WhatsApp.' }, { name: 'Didier B.', role: 'Quincaillerie', text: 'Je suis mon stock et mes dettes même sans internet.' }],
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
      <section className="bg-muted/50 px-4 py-12">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl font-bold mb-6 flex items-center gap-2"><Lightbulb className="h-6 w-6 text-primary" />Nos conseils</h2>
          <ol className="space-y-3">
            {page.tips.map((t, i) => (
              <li key={t} className="flex gap-3 rounded-xl bg-card border p-4"><span className="font-bold text-primary">{i + 1}.</span><span>{t}</span></li>
            ))}
          </ol>
        </div>
      </section>
      <section className="max-w-3xl mx-auto px-4 py-12">
        <h2 className="text-2xl font-bold mb-6">Ils utilisent FACELECT</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {page.testimonials.map((t) => (
            <figure key={t.name} className="rounded-xl border bg-card p-5">
              <Quote className="h-5 w-5 text-primary" />
              <blockquote className="mt-2">« {t.text} »</blockquote>
              <figcaption className="mt-3 text-sm text-muted-foreground"><strong className="text-foreground">{t.name}</strong> · {t.role}</figcaption>
            </figure>
          ))}
        </div>
      </section>
      <div className="text-center pb-12 text-sm text-muted-foreground space-x-4">
        {Object.keys(PAGES).filter((k) => k !== metier).map((k) => (
          <Link key={k} to={`/pour/${k}`} className="underline">FACELECT pour les {k}</Link>
        ))}
      </div>
      <SiteFooter />
    </div>
  );
}
