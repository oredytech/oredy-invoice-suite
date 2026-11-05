import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import facelectLogo from '@/assets/facelect-logo.png';

export default function TeamAccess() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [state, setState] = useState<'checking' | 'ready' | 'error'>('checking');
  const [pwd, setPwd] = useState('');
  const [pwd2, setPwd2] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const token_hash = params.get('token_hash');
    const type = (params.get('type') || 'invite') as 'invite' | 'magiclink';
    if (!token_hash) { setState('error'); return; }
    supabase.auth.verifyOtp({ token_hash, type }).then(({ error }) => setState(error ? 'error' : 'ready'));
  }, []);

  const save = async () => {
    if (pwd.length < 8) return toast.error('Au moins 8 caractères');
    if (pwd !== pwd2) return toast.error('Les mots de passe ne correspondent pas');
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password: pwd });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success('Mot de passe enregistré');
    window.location.href = '/dashboard';
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-primary/10 to-accent/10">
      <div className="w-full max-w-sm bg-card rounded-xl shadow-lg p-6 space-y-4">
        <img src={facelectLogo} alt="FACELECT" className="h-12 mx-auto" />
        <h1 className="text-xl font-bold text-center">Accès à votre équipe</h1>
        {state === 'checking' && <p className="text-center text-muted-foreground">Vérification du lien…</p>}
        {state === 'error' && (
          <div className="space-y-3 text-center">
            <p className="text-muted-foreground">Ce lien a expiré ou a déjà été utilisé. Demandez à votre responsable de renvoyer l’email, ou connectez-vous.</p>
            <Button className="rounded-xl w-full" onClick={() => navigate('/login')}>Se connecter</Button>
          </div>
        )}
        {state === 'ready' && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Choisissez votre mot de passe pour vos prochaines connexions.</p>
            <div><Label>Mot de passe</Label><Input type="password" value={pwd} onChange={(e) => setPwd(e.target.value)} /></div>
            <div><Label>Confirmer</Label><Input type="password" value={pwd2} onChange={(e) => setPwd2(e.target.value)} /></div>
            <Button className="rounded-xl w-full" disabled={saving} onClick={save}>{saving ? 'Enregistrement…' : 'Enregistrer et continuer'}</Button>
            <button className="text-xs text-muted-foreground underline w-full" onClick={() => (window.location.href = '/dashboard')}>Plus tard</button>
          </div>
        )}
      </div>
    </div>
  );
}
