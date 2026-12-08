import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { SiteHeader } from '@/components/public/SiteHeader';
import { SiteFooter } from '@/components/public/SiteFooter';
import { Button } from '@/components/ui/button';
import { sectors } from './Landing';

export default function SectorsPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <section className="facelect-gradient text-primary-foreground">
        <div className="container mx-auto px-4 py-16 text-center">
          <h1 className="text-3xl md:text-5xl font-bold">Secteurs</h1>
          <p className="mt-3 opacity-90 max-w-2xl mx-auto">FACELECT adapte ses menus, ses mots et ses outils à votre activité.</p>
        </div>
      </section>
      <section className="container mx-auto px-4 py-14 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {sectors.map(({ icon: Icon, label, desc, slug }) => (
          <div key={label} className="flex flex-col rounded-xl border bg-card p-6 shadow-sm">
            <div className="mb-3 inline-flex w-fit rounded-xl bg-primary/10 p-3 text-primary"><Icon className="h-7 w-7" /></div>
            <h2 className="font-semibold text-lg mb-1">{label}</h2>
            <p className="text-sm text-muted-foreground flex-1">{desc}</p>
            <Link to={slug ? `/pour/${slug}` : '/signup'} className="mt-4">
              <Button variant="outline" size="sm" className="gap-2">{slug ? 'Découvrir' : 'Commencer'} <ArrowRight className="h-4 w-4" /></Button>
            </Link>
          </div>
        ))}
      </section>
      <SiteFooter />
    </div>
  );
}
