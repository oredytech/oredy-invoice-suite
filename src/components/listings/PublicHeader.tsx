import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import facelectLogo from '@/assets/facelect-logo.png';

export function PublicHeader() {
  const { user } = useOfflineAuth();
  return (
    <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-md border-b">
      <div className="container mx-auto flex items-center justify-between py-3 px-4 gap-2">
        <Link to="/" className="flex items-center gap-2 min-w-0">
          <img src={facelectLogo} alt="FACELECT" className="w-8 h-8" />
          <span className="font-bold text-lg">FACELECT</span>
        </Link>
        <div className="flex items-center gap-2">
          <Link to="/logements" className="hidden sm:block text-sm hover:text-primary">Logements</Link>
          {user ? <Link to="/"><Button size="sm" className="rounded-xl">Mon espace</Button></Link> : <>
            <Link to="/login"><Button size="sm" variant="ghost">Connexion</Button></Link>
            <Link to="/signup"><Button size="sm" className="rounded-xl">Inscription</Button></Link>
          </>}
        </div>
      </div>
    </header>
  );
}
