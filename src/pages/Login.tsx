import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Wifi, WifiOff } from 'lucide-react';
import facelctLogo from '@/assets/facelect-logo.png';
import { safeRentalReturn } from '@/lib/rentalSharing';

export default function Login() {
  const navigate = useNavigate();
  const { signIn, user, loading: authLoading, isOnline } = useOfflineAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const back = safeRentalReturn(new URLSearchParams(window.location.search).get('retour'));
    if (back) localStorage.setItem('post-auth-redirect', back);
  }, []);

  useEffect(() => {
    if (user && !authLoading) {
      { const n = localStorage.getItem('post-auth-redirect'); localStorage.removeItem('post-auth-redirect'); navigate(n || '/'); }
    }
  }, [user, authLoading, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { error } = await signIn(email, password);

      if (error) {
        toast.error(error.message || 'Erreur de connexion');
      } else {
        toast.success(isOnline ? 'Bienvenue !' : 'Connecté en mode hors ligne !');
        { const n = localStorage.getItem('post-auth-redirect'); localStorage.removeItem('post-auth-redirect'); navigate(n || '/'); }
      }
    } catch (error: any) {
      toast.error(error.message || 'Erreur de connexion');
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-facelect-gradient">
        <div className="animate-spin h-8 w-8 border-4 border-white border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-facelect-gradient p-4">
      <div className="w-full max-w-md">
        <div className="bg-card rounded-2xl shadow-2xl p-6 sm:p-8 border border-border/50 backdrop-blur-sm">
          {/* Online/Offline Badge */}
          <div className="flex justify-center mb-4">
            <Badge
              variant={isOnline ? 'default' : 'secondary'}
              className={`flex items-center gap-1.5 px-3 py-1 ${
                isOnline
                  ? 'bg-facelect-green/10 text-facelect-green border-facelect-green/30'
                  : 'bg-orange-500/10 text-orange-500 border-orange-500/30'
              }`}
            >
              {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              {isOnline ? 'En ligne' : 'Mode hors ligne'}
            </Badge>
          </div>

          <div className="flex flex-col items-center mb-6 sm:mb-8">
            <div className="p-3 sm:p-4 rounded-2xl bg-gradient-to-br from-facelect-blue to-facelect-green mb-4 shadow-lg">
              <img src={facelctLogo} alt="FACELECT" className="w-12 h-12 sm:w-16 sm:h-16 object-contain" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground">Connexion</h1>
            <p className="text-muted-foreground mt-1 text-sm sm:text-base">Accédez à FACELECT</p>
          </div>

          {!isOnline && (
            <div className="mb-4 p-3 rounded-lg bg-orange-500/10 border border-orange-500/30 text-orange-600 text-sm">
              <p className="font-medium">Mode hors ligne</p>
              <p className="text-xs mt-1 opacity-80">
                Connectez-vous avec vos identifiants locaux. Vos données seront synchronisées au retour de la connexion.
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="votre@email.com"
                className="input-facelect"
                required
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-sm">Mot de passe</Label>
                <Link to="/mot-de-passe-oublie" className="text-xs text-facelect-blue hover:underline">Mot de passe oublié ?</Link>
              </div>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input-facelect"
                required
              />
            </div>

            <Button type="submit" className="w-full btn-facelect py-5 sm:py-6" disabled={loading}>
              {loading ? 'Connexion...' : 'Se connecter'}
            </Button>
          </form>

          <p className="text-center text-xs sm:text-sm text-muted-foreground mt-5 sm:mt-6">
            Pas encore de compte ?{' '}
            <Link to="/signup" className="text-facelect-blue hover:underline font-medium">
              Créer un compte
            </Link>
          </p>
        </div>

        <p className="text-center text-xs text-white/60 mt-4 sm:mt-6">
          © {new Date().getFullYear()} FACELECT - Facture Électronique
        </p>
      </div>
    </div>
  );
}