import { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import facelectLogo from '@/assets/facelect-logo.png';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setSending(false);
    if (error) return toast.error("Envoi impossible. Vérifiez votre connexion internet et réessayez.");
    setSent(true);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-facelect-gradient">
      <div className="w-full max-w-sm bg-card rounded-2xl shadow-2xl p-6 space-y-4">
        <img src={facelectLogo} alt="FACELECT" className="h-12 mx-auto" />
        <h1 className="text-xl font-bold text-center">Mot de passe oublié</h1>
        {sent ? (
          <p className="text-sm text-center text-muted-foreground">
            Si un compte existe pour {email}, un email avec un lien pour choisir un nouveau mot de passe vient d’être envoyé. Pensez à vérifier les spams.
          </p>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <p className="text-sm text-muted-foreground">Entrez l’email de votre compte FACELECT. Une connexion internet est nécessaire.</p>
            <div><Label htmlFor="fe">Email</Label><Input id="fe" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="votre@email.com" /></div>
            <Button type="submit" className="rounded-xl w-full btn-facelect" disabled={sending}>{sending ? 'Envoi…' : 'Recevoir le lien'}</Button>
          </form>
        )}
        <Link to="/login" className="block text-center text-sm text-facelect-blue hover:underline">Retour à la connexion</Link>
      </div>
    </div>
  );
}
