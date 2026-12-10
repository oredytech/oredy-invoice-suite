import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import facelectLogo from '@/assets/facelect-logo.png';

export default function ResetPassword() {
  const [state, setState] = useState<'checking' | 'ready' | 'error'>('checking');
  const [pwd, setPwd] = useState('');
  const [pwd2, setPwd2] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const isRecovery = window.location.hash.includes('type=recovery');
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setState('ready');
    });
    const timer = setTimeout(async () => {
      const { data: s } = await supabase.auth.getSession();
      setState((cur) => (cur === 'ready' ? cur : s.session && isRecovery ? 'ready' : 'error'));
    }, 2500);
    return () => { data.subscription.unsubscribe(); clearTimeout(timer); };
  }, []);

  const save = async () => {
    if (pwd.length < 8) return toast.error('Au moins 8 caractères');
    if (pwd !== pwd2) return toast.error('Les mots de passe ne correspondent pas');
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password: pwd });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success('Nouveau mot de passe enregistré');
    window.location.href = '/dashboard';
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-facelect-gradient">
      <div className="w-full max-w-sm bg-card rounded-2xl shadow-2xl p-6 space-y-4">
        <img src={facelectLogo} alt="FACELECT" className="h-12 mx-auto" />
        <h1 className="text-xl font-bold text-center">Nouveau mot de passe</h1>
        {state === 'checking' && <p className="text-center text-muted-foreground">Vérification du lien…</p>}
        {state === 'error' && (
          <div className="space-y-3 text-center">
            <p className="text-muted-foreground">Ce lien a expiré ou a déjà été utilisé. Demandez un nouveau lien.</p>
            <Button asChild className="rounded-xl w-full"><Link to="/mot-de-passe-oublie">Demander un nouveau lien</Link></Button>
          </div>
        )}
        {state === 'ready' && (
          <div className="space-y-3">
            <div><Label htmlFor="np">Nouveau mot de passe</Label><Input id="np" type="password" value={pwd} onChange={(e) => setPwd(e.target.value)} /></div>
            <div><Label htmlFor="np2">Confirmer</Label><Input id="np2" type="password" value={pwd2} onChange={(e) => setPwd2(e.target.value)} /></div>
            <Button className="rounded-xl w-full" disabled={saving} onClick={save}>{saving ? 'Enregistrement…' : 'Enregistrer'}</Button>
          </div>
        )}
      </div>
    </div>
  );
}
