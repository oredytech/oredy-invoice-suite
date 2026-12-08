import { useEffect, useState } from 'react';
import { Fingerprint, LockKeyhole, ShieldCheck } from 'lucide-react';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { readDeviceLock, setDevicePassword, registerBiometric, canUseBiometrics, hasDeviceLock, checkDevicePassword, unlockBiometric, removeDeviceLock, type DeviceLock } from '@/lib/deviceLock';

export function DeviceSecuritySettings() {
  const { user } = useOfflineAuth();
  const [lock, setLock] = useState<DeviceLock>({});
  const [supported, setSupported] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [current, setCurrent] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (user) void readDeviceLock(user.id).then(setLock); void canUseBiometrics().then(setSupported).catch(() => {}); }, [user?.id]);
  const perform = async (action: 'password' | 'biometric' | 'remove') => {
    if (!user || busy) return;
    setBusy(true);
    try {
      if (hasDeviceLock(lock)) {
        const valid = lock.password ? await checkDevicePassword(user.id, current) : await unlockBiometric(user.id);
        if (!valid) throw new Error('Vérifiez d’abord votre protection actuelle');
      }
      if (action === 'password') {
        if (password !== confirmation) throw new Error('Les mots de passe ne correspondent pas');
        await setDevicePassword(user.id, password);
      } else if (action === 'biometric') await registerBiometric(user.id, user.email);
      else await removeDeviceLock(user.id);
      setLock(await readDeviceLock(user.id)); setPassword(''); setConfirmation(''); setCurrent('');
      toast.success('Protection de cet appareil enregistrée');
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Protection indisponible'); }
    finally { setBusy(false); }
  };
  return <Card><CardHeader><CardTitle className="flex items-center gap-2 text-lg"><ShieldCheck className="h-5 w-5 text-primary" />Protection de cet appareil</CardTitle></CardHeader><CardContent className="space-y-4">
    <p className="text-sm text-muted-foreground">{hasDeviceLock(lock) ? 'Protection active au retour dans l’application.' : 'Accès local conservé sans nouvelle connexion.'} Le verrouillage est facultatif et ne chiffre pas le fichier JSON.</p>
    {lock.password && <div className="space-y-2"><Label htmlFor="device-current">Mot de passe actuel de cet appareil</Label><Input id="device-current" type="password" autoComplete="current-password" value={current} onChange={e => setCurrent(e.target.value)} /></div>}
    <form className="space-y-3" onSubmit={e => { e.preventDefault(); void perform('password'); }}>
      <div className="space-y-2"><Label htmlFor="device-password">Nouveau mot de passe local</Label><Input id="device-password" type="password" autoComplete="new-password" minLength={8} value={password} onChange={e => setPassword(e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="device-confirm">Confirmer le mot de passe</Label><Input id="device-confirm" type="password" autoComplete="new-password" value={confirmation} onChange={e => setConfirmation(e.target.value)} /></div>
      <Button type="submit" disabled={busy || !password} className="w-full sm:w-auto"><LockKeyhole className="h-4 w-4 mr-2" />Enregistrer le mot de passe</Button>
    </form>
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
      {supported && <Button disabled={busy} variant="outline" onClick={() => void perform('biometric')}><Fingerprint className="h-4 w-4 mr-2" />Activer la reconnaissance de l’appareil</Button>}
      {hasDeviceLock(lock) && <><Button variant="outline" onClick={() => window.dispatchEvent(new Event('facelect-lock-device'))}>Verrouiller</Button><Button disabled={busy} variant="ghost" onClick={() => void perform('remove')}>Retirer la protection</Button></>}
    </div>
    {!supported && <p className="text-xs text-muted-foreground">La reconnaissance de l’appareil n’est pas disponible ici. Le mot de passe local fonctionne sans internet.</p>}
  </CardContent></Card>;
}