import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import facelectLogo from '@/assets/facelect-logo.png';

const LINKS = [
  { to: '/welcome', label: 'Accueil' },
  { to: '/welcome#features', label: 'Fonctionnalités' },
  { to: '/welcome#secteurs', label: 'Secteurs' },
  { to: '/boutique', label: 'Boutique' },
  { to: '/logements', label: 'Logements' },
  { to: '/guide', label: 'Guide' },
];

export function SiteHeader() {
  const { user } = useOfflineAuth();
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-md border-b">
      <div className="container mx-auto flex items-center justify-between py-3 px-4 gap-2">
        <Link to="/welcome" className="flex items-center gap-2 min-w-0">
          <img src={facelectLogo} alt="FACELECT" className="w-8 h-8" />
          <span className="font-bold text-lg">FACELECT</span>
        </Link>
        <nav className="hidden md:flex items-center gap-6 text-sm">
          {LINKS.map((l) => <Link key={l.to} to={l.to} className="hover:text-primary transition-colors">{l.label}</Link>)}
        </nav>
        <div className="flex items-center gap-2">
          {user ? (
            <Link to="/dashboard"><Button size="sm" className="rounded-xl">Mon espace</Button></Link>
          ) : (
            <>
              <Link to="/login"><Button variant="ghost" size="sm">Connexion</Button></Link>
              <Link to="/signup" className="hidden md:block"><Button size="sm" className="rounded-xl">Commencer</Button></Link>
            </>
          )}
          <Button variant="ghost" size="icon" className="md:hidden" aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'} onClick={() => setOpen((o) => !o)}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>
      {open && (
        <nav className="md:hidden border-t bg-background px-4 py-3 flex flex-col gap-1 text-sm">
          {LINKS.map((l) => <Link key={l.to} to={l.to} onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 hover:bg-muted">{l.label}</Link>)}
          {!user && <Link to="/signup" onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 font-medium text-primary hover:bg-muted">Commencer gratuitement</Link>}
        </nav>
      )}
    </header>
  );
}
