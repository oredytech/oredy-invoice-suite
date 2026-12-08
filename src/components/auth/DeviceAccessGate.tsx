import { useEffect, useState, useRef, type ReactNode } from 'react';
import { LockKeyhole, Fingerprint, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { hasDeviceLock, readDeviceLock, checkDevicePassword, unlockBiometric, removeDeviceLock, type DeviceLock } from '@/lib/deviceLock';
import { restoreDeviceFolder } from '@/lib/deviceFolder';
import { supabase } from '@/integrations/supabase/client';

export function DeviceAccessGate({ children }: { children: ReactNode }) {
  const { user, loading, signOut } = useOfflineAuth();
  const [owner, setOwner] = useState('');
  const [lock, setLock] = useState<DeviceLock>({});
  const [locked, setLocked] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [recover, setRecover] = useState(false);
  const mounted = useRef(false);
  useEffect(() => {
    let cancelled = false;
    mounted.current = false; setOwner('');
    if (!user) return;
    const id = user.id;
    void (async () => {
      const config = await readDeviceLock(id);
      if (cancelled) return;
      setLock(config); setLocked(hasDeviceLock(config));
      if (!hasDeviceLock(config)) await restoreDeviceFolder(id).catch(() => {});
      if (!cancelled) { mounted.current = !hasDeviceLock(config); setOwner(id); }
    })();
    const hide = async () => {
      if (document.visibilityState !== 'hidden') return;
      const current = await readDeviceLock(id);
      if (!cancelled && hasDeviceLock(current)) { setLock(current); setLocked(true); setPassword(''); }
    };
    const explicit = () => { void readDeviceLock(id).then(current => { if (!cancelled) { setLock(current); setLocked(hasDeviceLock(current)); } }); };
    document.addEventListener('visibilitychange', hide); window.addEventListener('facelect-lock-device', explicit);
    return () => { cancelled = true; document.removeEventListener('visibilitychange', hide); window.removeEventListener('facelect-lock-device', explicit); };
  }, [user?.id]);
  const unlock = async (biometric = false) => {
    if (!user || busy) return;
    setBusy(true); setError('');
    try {
      let valid = false;
      if (recover) {
        const result = await supabase.auth.signInWithPassword({ email: user.email, password });
        valid = !result.error && result.data.user?.id === user.id;
        if (valid) { await removeDeviceLock(user.id); setLock({}); }
      } else valid = biometric ? await unlockBiometric(user.id) : await checkDevicePassword(user.id, password);
      if (!valid) { setError('Vérification refusée. Réessayez ou utilisez votre autre méthode.'); return; }
      if (!mounted.current) await restoreDeviceFolder(user.id).catch(() => {});
      mounted.current = true; setLocked(false); setPassword(''); setRecover(false);
    } catch { setError(recover ? 'Connexion internet requise pour récupérer l’accès.' : 'Vérification annulée ou indisponible.'); }
    finally { setBusy(false); }
  };
  if (!user && !loading) return <>{children}</>;
  if (loading || owner !== user?.id) return <div className="min-h-svh bg-background flex items-center justify-center"><LockKeyhole className="h-8 w-8 text-primary animate-pulse" aria-label="Ouverture locale" /></div>;
  return <>
    {mounted.current && <div hidden={locked}>{children}</div>}
    {locked && <div className="fixed inset-0 z-[100] bg-background flex items-center justify-center p-5 overflow-y-auto">
      <div className="w-full max-w-sm space-y-6 max-h-full">
        <div className="space-y-2 text-center"><LockKeyhole className="h-10 w-10 mx-auto text-primary" /><h1 className="text-2xl font-bold">FACELECT</h1><h2 className="font-medium">Déverrouiller cet appareil</h2></div>
        <form className="space-y-4" onSubmit={e => { e.preventDefault(); void unlock(); }}>
          {(lock.password || recover) && <div className="space-y-2"><Label htmlFor="device-unlock">{recover ? 'Mot de passe du compte FACELECT' : 'Mot de passe de cet appareil'}</Label><Input id="device-unlock" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} /><Button className="w-full" disabled={busy || !password} type="submit"><LockKeyhole className="h-4 w-4 mr-2" />{recover ? 'Vérifier mon compte' : 'Déverrouiller'}</Button></div>}
          {lock.biometric && !recover && <Button type="button" variant="outline" className="w-full" disabled={busy} onClick={() => void unlock(true)}><Fingerprint className="h-4 w-4 mr-2" />Reconnaissance de l’appareil</Button>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </form>
        <div className="flex flex-col gap-2"><Button variant="ghost" onClick={() => { setRecover(!recover); setPassword(''); setError(''); }}>{recover ? 'Retour au déverrouillage local' : 'Accès oublié ? Vérifier mon compte en ligne'}</Button><Button variant="ghost" onClick={() => void signOut()}><LogOut className="h-4 w-4 mr-2" />Déconnecter</Button></div>
      </div>
    </div>}
  </>;
}