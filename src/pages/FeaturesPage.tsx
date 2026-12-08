import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { SiteHeader } from '@/components/public/SiteHeader';
import { SiteFooter } from '@/components/public/SiteFooter';
import { Button } from '@/components/ui/button';
import { features, showcases } from './Landing';

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <section className="facelect-gradient text-primary-foreground">
        <div className="container mx-auto px-4 py-16 text-center">
          <h1 className="text-3xl md:text-5xl font-bold">Fonctionnalités</h1>
          <p className="mt-3 opacity-90 max-w-2xl mx-auto">Tout ce dont vous avez besoin pour facturer, encaisser et suivre votre activité, même sans internet.</p>
        </div>
      </section>
      <section className="container mx-auto px-4 py-14 grid md:grid-cols-2 lg:grid-cols-3 gap-5">
        {features.map(({ icon: Icon, title, desc }) => (
          <div key={title} className="rounded-xl border bg-card p-6 shadow-sm hover:shadow-md transition-shadow">
            <div className="mb-3 inline-flex rounded-xl bg-primary/10 p-3 text-primary"><Icon className="h-6 w-6" /></div>
            <h2 className="font-semibold text-lg mb-1">{title}</h2>
            <p className="text-sm text-muted-foreground">{desc}</p>
          </div>
        ))}
      </section>
      {showcases.map((sc, i) => (
        <section key={sc.title} className={sc.bg}>
          <div className="container mx-auto px-4 py-14 grid md:grid-cols-2 gap-10 items-center">
            <div className={i % 2 ? 'md:order-2' : ''}>
              <span className="inline-block px-3 py-1 rounded-full bg-primary/15 text-primary text-xs font-semibold mb-3">{sc.tag}</span>
              <h2 className="text-2xl md:text-3xl font-bold mb-3">{sc.title}</h2>
              <p className="text-muted-foreground mb-4">{sc.desc}</p>
              <ul className="space-y-2">{sc.points.map(pt => <li key={pt} className="flex gap-2 text-sm"><CheckCircle2 className="h-5 w-5 text-primary shrink-0" />{pt}</li>)}</ul>
            </div>
            <img src={sc.img} alt={sc.title} loading="lazy" className="w-full rounded-2xl border shadow-xl bg-card" />
          </div>
        </section>
      ))}
      <section className="container mx-auto px-4 py-14 text-center">
        <Link to="/signup"><Button size="lg" className="facelect-gradient text-primary-foreground gap-2">Commencer gratuitement <ArrowRight className="h-4 w-4" /></Button></Link>
      </section>
      <SiteFooter />
    </div>
  );
}
