import { SiteFooter } from '@/components/public/SiteFooter';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Building2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PublicHeader } from '@/components/listings/PublicHeader';
import { ListingsBrowser } from '@/components/listings/ListingsBrowser';

export default function Listings() {
  useEffect(() => { document.title = 'Logements à louer — FACELECT'; }, []);
  return (
    <div className="min-h-screen bg-background">
      <PublicHeader />
      <section className="facelect-gradient text-white">
        <div className="container mx-auto px-4 py-10 md:py-14">
          <h1 className="text-3xl md:text-4xl font-bold">Logements à louer</h1>
          <p className="mt-2 opacity-90 max-w-xl">Maisons, appartements, studios et bureaux publiés par les bailleurs. Créez un compte gratuit pour postuler.</p>
        </div>
      </section>
      <main className="container mx-auto px-4 py-8">
        <ListingsBrowser />
        <div className="mt-10 rounded-xl border bg-muted/40 p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3"><Building2 className="w-8 h-8 text-primary shrink-0" />
            <div><h2 className="font-semibold">Vous avez un bien à louer ?</h2><p className="text-sm text-muted-foreground">Publiez-le gratuitement, recevez les candidatures et encaissez vos loyers par Mobile Money.</p></div></div>
          <Link to="/signup"><Button className="rounded-xl">Publier mon bien</Button></Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
