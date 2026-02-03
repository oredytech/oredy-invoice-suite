import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Wifi, WifiOff } from 'lucide-react';
import facelctLogo from '@/assets/facelect-logo.png';
import { registerOfflineUser } from '@/lib/offlineAuth';

export default function Signup() {
  const navigate = useNavigate();
  const { signUp } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      toast.error('Les mots de passe ne correspondent pas');
      return;
    }

    if (password.length < 6) {
      toast.error('Le mot de passe doit contenir au moins 6 caractères');
      return;
    }

    setLoading(true);

    try {
      if (isOnline) {
        // Try cloud signup first
        const { error } = await signUp(email, password);

        if (error) {
          // If cloud fails due to network, create offline account
          if (error.message.includes('network') || error.message.includes('fetch')) {
            try {
              await registerOfflineUser(email, password);
              toast.success('Compte créé en mode hors ligne !');
              navigate('/');
              return;
            } catch (offlineError: any) {
              toast.error(offlineError.message || "Erreur lors de l'inscription");
            }
          } else {
            toast.error(error.message || "Erreur lors de l'inscription");
          }
        } else {
          // Cloud signup successful, also create offline user
          try {
            await registerOfflineUser(email, password);
          } catch (e) {
            // Ignore if already exists
          }
          toast.success('Compte créé avec succès !');
          navigate('/');
        }
      } else {
        // Offline mode
        try {
          await registerOfflineUser(email, password);
          toast.success('Compte créé en mode hors ligne !');
          navigate('/');
        } catch (error: any) {
          toast.error(error.message || "Erreur lors de l'inscription");
        }
      }
    } catch (error: any) {
      toast.error(error.message || "Erreur lors de l'inscription");
    } finally {
      setLoading(false);
    }
  };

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
            <h1 className="text-xl sm:text-2xl font-bold text-foreground">Créer un compte</h1>
            <p className="text-muted-foreground mt-1 text-sm sm:text-base">Rejoignez FACELECT</p>
          </div>

          {!isOnline && (
            <div className="mb-4 p-3 rounded-lg bg-orange-500/10 border border-orange-500/30 text-orange-600 text-sm">
              <p className="font-medium">Mode hors ligne</p>
              <p className="text-xs mt-1 opacity-80">
                Votre compte sera créé localement et synchronisé au retour de la connexion.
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
              <Label htmlFor="password" className="text-sm">Mot de passe</Label>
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

            <div className="space-y-2">
              <Label htmlFor="confirmPassword" className="text-sm">Confirmer le mot de passe</Label>
              <Input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="input-facelect"
                required
              />
            </div>

            <Button type="submit" className="w-full btn-facelect py-5 sm:py-6" disabled={loading}>
              {loading ? 'Création...' : 'Créer mon compte'}
            </Button>
          </form>

          <p className="text-center text-xs sm:text-sm text-muted-foreground mt-5 sm:mt-6">
            Déjà un compte ?{' '}
            <Link to="/login" className="text-facelect-blue hover:underline font-medium">
              Se connecter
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
