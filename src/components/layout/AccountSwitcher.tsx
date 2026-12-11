import { useState } from 'react';
import { UsersRound, UserPlus, Check, Trash2 } from 'lucide-react';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { readSavedAccounts, forgetAccount } from '@/lib/accountSwitcher';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';

export function AccountSwitcher() {
  const { user, switchAccount, isOnline } = useOfflineAuth();
  const [open, setOpen] = useState(false);
  const [accounts, setAccounts] = useState(readSavedAccounts);
  const [email, setEmail] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!isOnline) { setError('Une connexion internet est nécessaire pour changer de compte.'); return; }
    if (!email || !window.confirm('Changer de compte ? Enregistrez vos saisies en cours avant de continuer.')) return;
    setBusy(true); setError('');
    const result = await switchAccount(email.trim(), password);
    setBusy(false);
    if (result.error) setError(result.error.message);
    else { setPassword(''); setOpen(false); }
  }
  return <>
    <Button size="icon" variant="outline" className="h-9 w-9 shrink-0 bg-background text-foreground" aria-label="Changer de compte" title="Changer de compte" onClick={() => { setAccounts(readSavedAccounts()); setEmail(null); setPassword(''); setError(''); setOpen(true); }}><UsersRound className="h-5 w-5" /></Button>
    <Dialog open={open} onOpenChange={value => { if (!busy) { setOpen(value); setPassword(''); } }}>
      <DialogContent className="max-w-sm min-w-0 overflow-hidden"><DialogHeader className="min-w-0"><DialogTitle>Mes comptes FACELECT</DialogTitle><DialogDescription>Deux comptes sur cet appareil. Le mot de passe du compte choisi est demandé pour protéger son accès.</DialogDescription></DialogHeader>
        <div className="min-w-0 space-y-2">{accounts.map(account => <div key={account.id} className="flex min-w-0 items-center gap-1">
          <Button disabled={busy || account.id === user?.id} variant="outline" className="min-w-0 flex-1 justify-start" onClick={() => { setEmail(account.email); setError(''); }}><span className="truncate" data-no-translate>{account.email}</span>{account.id === user?.id && <Check className="ml-auto h-4 w-4 shrink-0" />}</Button>
          {account.id !== user?.id && <Button disabled={busy} size="icon" variant="ghost" aria-label="Retirer ce compte de la liste" title="Retirer ce compte de la liste" onClick={() => { forgetAccount(account.id); setAccounts(readSavedAccounts()); setEmail(null); }}><Trash2 className="h-4 w-4" /></Button>}
        </div>)}</div>
        {accounts.length < 2 && email === null && <Button variant="outline" onClick={() => setEmail('')}><UserPlus className="mr-2 h-4 w-4" />Ajouter un compte</Button>}
        {email !== null && <form onSubmit={submit} className="space-y-3"><div className="space-y-1"><Label htmlFor="switch-email">Email du compte</Label><Input id="switch-email" type="email" autoComplete="username" required value={email} disabled={busy} onChange={e => setEmail(e.target.value)} /></div><div className="space-y-1"><Label htmlFor="switch-password">Mot de passe</Label><Input id="switch-password" type="password" autoComplete="current-password" required value={password} disabled={busy} onChange={e => setPassword(e.target.value)} /></div><Button className="w-full" disabled={busy || !isOnline}>{busy ? 'Connexion…' : 'Ouvrir ce compte'}</Button></form>}
        {!isOnline && <p className="text-sm text-muted-foreground">Connectez-vous à internet pour ajouter ou changer de compte.</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </DialogContent>
    </Dialog>
  </>;
}