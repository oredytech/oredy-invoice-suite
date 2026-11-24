import { useState } from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

/** Confirms by SMS code that the user owns the Mobile Money number that will be debited. */
export function SenderPhoneVerification({ phone, onVerified }: { phone: string; onVerified: () => void }) {
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const call = async (body: Record<string, string>) => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('verify-sender-phone', { body });
    setBusy(false);
    if (data?.ok) return true;
    const details = error?.context instanceof Response ? await error.context.json().catch(() => null) : null;
    toast.error(data?.error || details?.error || 'Vérification indisponible');
    return false;
  };

  const send = async () => { if (await call({ action: 'send', phone })) { setSent(true); toast.success('Code envoyé par SMS'); } };
  const confirm = async () => {
    if (await call({ action: 'confirm', phone, code })) { toast.success('Numéro confirmé'); setCode(''); setSent(false); onVerified(); }
  };

  return (
    <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 space-y-2 text-sm">
      <p className="flex items-start gap-2"><ShieldCheck className="w-4 h-4 mt-0.5 shrink-0 text-primary" />
        Pour votre sécurité, confirmez que ce numéro vous appartient. Nous envoyons un code par SMS à ce numéro, une seule fois.</p>
      {!sent ? (
        <Button type="button" variant="outline" onClick={send} disabled={busy} className="w-full rounded-xl">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Recevoir le code par SMS'}
        </Button>
      ) : (
        <div className="flex gap-2">
          <Input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="Code à 6 chiffres" inputMode="numeric" className="h-11" />
          <Button type="button" onClick={confirm} disabled={busy || code.length !== 6} className="h-11 rounded-xl shrink-0">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Confirmer'}
          </Button>
        </div>
      )}
      {sent && <button type="button" onClick={send} disabled={busy} className="text-xs text-muted-foreground underline">Renvoyer le code</button>}
    </div>
  );
}
