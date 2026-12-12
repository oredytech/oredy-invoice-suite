import { EmojiIcon } from '@/components/common/EmojiIcon';
import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Wifi, WifiOff, ArrowLeft } from 'lucide-react';
import { SECTORS } from '@/config/sectors';
import { supabase } from '@/integrations/supabase/client';
import { UsageModesPicker } from '@/components/UsageModesPicker';
import type { UsageMode } from '@/config/usageModes';
import facelctLogo from '@/assets/facelect-logo.png';
import { safeRentalReturn } from '@/lib/rentalSharing';

export default function Signup() {
  const navigate = useNavigate();
  const { signUp, user, loading: authLoading, isOnline } = useOfflineAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [sector, setSector] = useState('');
  const [loading, setLoading] = useState(false);
  const [modes, setModes] = useState<UsageMode[]>(() => {
    const p = new URLSearchParams(window.location.search);
    const back = safeRentalReturn(p.get('retour'));
    if (back) localStorage.setItem('post-auth-redirect', back);
    if (p.get('ref')) localStorage.setItem('facelect-ref', p.get('ref')!);
    const m = p.get('mode');
    return (['tenant', 'landlord', 'billing', 'school', 'transfer', 'supplier'].includes(m || '') ? [m as UsageMode] : []);
  });
  const needsSector = modes.includes('billing');
  const goNext = () => { const n = localStorage.getItem('post-auth-redirect'); localStorage.removeItem('post-auth-redirect'); navigate(n || '/'); };

  useEffect(() => {
    if (user && !authLoading) {
      goNext();
    }
  }, [user, authLoading, navigate]);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const goStep2 = () => {
    if (!/^\S+@\S+\.\S+$/.test(email)) { toast.error('Entrez une adresse email valide'); return; }
    if (password.length < 6) { toast.error('Le mot de passe doit contenir au moins 6 caractères'); return; }
    if (password !== confirmPassword) { toast.error('Les mots de passe ne correspondent pas'); return; }
    setStep(2);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) { goStep2(); return; }
    if (step === 2) {
      if (!modes.length) { toast.error('Choisissez au moins une utilisation de FACELECT'); return; }
      if (needsSector) { setStep(3); return; }
    }

    if (!modes.length) {
      toast.error('Choisissez au moins une utilisation de FACELECT');
      return;
    }
    if (needsSector && !sector) {
      toast.error('Veuillez choisir votre secteur d\'activité');
      return;
    }

    if (password !== confirmPassword) {
      toast.error('Les mots de passe ne correspondent pas');
      return;
    }

    if (password.length < 6) {
      toast.error('Le mot de passe doit contenir au moins 6 caractères');
      return;
    }

    setLoading(true);
    const finalSector = needsSector ? sector : (modes.includes('school') ? 'ecole' : 'entreprise');
    localStorage.setItem('pending-usage-modes', JSON.stringify(modes));

    try {
      const { error } = await signUp(email, password);

      if (error) {
        toast.error(error.message || "Erreur lors de l'inscription");
      } else {
        // Save sector to profile after signup
        if (isOnline) {
          const { data: { user: newUser } } = await supabase.auth.getUser();
          if (newUser) {
            await supabase.from('profiles').update({ sector: finalSector, usage_modes: modes }).eq('user_id', newUser.id);
            const ref = new URLSearchParams(window.location.search).get('ref') || localStorage.getItem('facelect-ref');
            if (ref) { await supabase.rpc('apply_referral', { p_code: ref }); localStorage.removeItem('facelect-ref'); }
          }
        }
        toast.success(isOnline ? 'Compte créé avec succès !' : 'Compte créé en mode hors ligne !');
        goNext();
      }
    } catch (error: any) {
      toast.error(error.message || "Erreur lors de l'inscription");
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
        <Link to="/welcome" className="inline-flex items-center gap-1 text-sm text-primary-foreground/90 hover:text-primary-foreground mb-3">
          <ArrowLeft className="h-4 w-4" /> Retour à l’accueil
        </Link>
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

          <div className="flex flex-col items-center mb-6">
            <div className="p-3 rounded-2xl bg-gradient-to-br from-facelect-blue to-facelect-green mb-4 shadow-lg">
              <img src={facelctLogo} alt="FACELECT" className="w-12 h-12 sm:w-16 sm:h-16 object-contain" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground">Créer un compte</h1>
            <p className="text-muted-foreground mt-1 text-sm">Rejoignez FACELECT</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-xs font-medium text-muted-foreground text-center">Étape {step} sur {needsSector ? 3 : 2} · {step === 1 ? 'Vos identifiants' : step === 2 ? 'Vos besoins' : 'Votre secteur'}</p>
            {step === 1 && <>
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

            </>}
            {step === 2 && <>
            <div className="space-y-2">
              <Label className="text-sm font-medium">Que voulez-vous faire avec FACELECT ?</Label>
              <p className="text-xs text-muted-foreground">Choisissez une ou plusieurs options. Vous verrez uniquement ce qui vous concerne (modifiable plus tard).</p>
              <UsageModesPicker value={modes} onChange={setModes} />
            </div>

            {/* Sector Selection */}
            </>}
            {step === 3 && needsSector && <>
            <div className="space-y-2">
              <Label className="text-sm font-medium">Secteur d'activité</Label>
              <div className="grid grid-cols-2 gap-2">
                {SECTORS.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setSector(s.key)}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border text-left text-sm transition-all ${
                      sector === s.key
                        ? 'border-primary bg-primary/10 ring-2 ring-primary/30'
                        : 'border-border hover:border-primary/50 hover:bg-muted/50'
                    }`}
                  >
                    <EmojiIcon e={s.icon} className="h-5 w-5 text-primary" />
                    <span className="font-medium text-foreground">{s.label}</span>
                  </button>
                ))}
              </div>
              {sector && (
                <p className="text-xs text-muted-foreground">
                  {SECTORS.find(s => s.key === sector)?.description}
                </p>
              )}
            </div>
            </>}
            {step === 1 ? (
              <Button type="button" className="w-full btn-facelect py-5" onClick={goStep2}>Continuer</Button>
            ) : (
              <div className="flex gap-2">
                <Button type="button" variant="outline" className="py-5" onClick={() => setStep(step === 3 ? 2 : 1)}><ArrowLeft className="h-4 w-4 mr-1" />Retour</Button>
                <Button type="submit" className="flex-1 btn-facelect py-5" disabled={loading}>
                  {loading ? 'Création...' : step === 2 && needsSector ? 'Continuer' : 'Créer mon compte'}
                </Button>
              </div>
            )}
          </form>

          <p className="text-center text-xs sm:text-sm text-muted-foreground mt-5">
            Déjà un compte ?{' '}
            <Link to="/login" className="text-facelect-blue hover:underline font-medium">
              Se connecter
            </Link>
          </p>
        </div>

        <p className="text-center text-xs text-white/60 mt-4">
          © {new Date().getFullYear()} FACELECT - Facture Électronique
        </p>
      </div>
    </div>
  );
}
