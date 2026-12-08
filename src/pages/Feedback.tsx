import { EmojiIcon } from '@/components/common/EmojiIcon';
import { useEffect, useState } from 'react';
import { MessageSquarePlus, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { FEEDBACK_KINDS, FEEDBACK_STATUS, kindLabel } from '@/lib/feedback';

type Row = { id: string; kind: string; title: string; message: string; status: string; admin_reply: string | null; created_at: string };

export default function Feedback() {
  const { user } = useOfflineAuth();
  const [kind, setKind] = useState<string>('idea');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const load = async () => {
    if (!user) return;
    const { data } = await supabase.from('feedback').select('id,kind,title,message,status,admin_reply,created_at').eq('user_id', user.id).order('created_at', { ascending: false });
    setRows((data as Row[]) || []);
  };
  useEffect(() => { load(); }, [user?.id]);
  const send = async () => {
    if (!user) return toast.error('Connectez-vous pour envoyer votre message');
    if (title.trim().length < 3) return toast.error('Donnez un titre (3 caractères min.)');
    if (message.trim().length < 5) return toast.error('Décrivez votre demande');
    if (!navigator.onLine) return toast.error('Connectez-vous à Internet pour envoyer');
    setBusy(true);
    const { error } = await supabase.from('feedback').insert({ user_id: user.id, user_email: user.email, kind, title: title.trim(), message: message.trim(), page: window.location.pathname }).select('id').single();
    setBusy(false);
    if (error) return toast.error('Envoi impossible : ' + error.message);
    toast.success('Votre message est enregistré dans les suggestions de l’administration');
    setTitle(''); setMessage(''); load();
  };
  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><MessageSquarePlus className="w-6 h-6 text-primary" />Suggestions & problèmes</h1>
        <p className="text-sm text-muted-foreground">Aidez-nous à améliorer FACELECT : proposez une idée ou signalez ce qui ne marche pas.</p>
      </div>
      <div className="rounded-xl border bg-card p-4 space-y-3">
        <div className="grid grid-cols-2 gap-2">
          {FEEDBACK_KINDS.map((k) => (
            <button key={k.key} type="button" aria-pressed={kind === k.key} onClick={() => setKind(k.key)}
              className={`rounded-xl border p-3 text-left text-sm flex items-center gap-2 ${kind === k.key ? 'border-primary bg-primary/10 ring-2 ring-primary/30' : 'hover:bg-muted/50'}`}>
              <EmojiIcon e={k.icon} className="h-5 w-5 text-primary" />{k.label}
            </button>
          ))}
        </div>
        <Input placeholder="Titre (ex. : Ajouter l’export Excel)" value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} />
        <Textarea rows={5} placeholder={kind === 'bug' ? 'Que faisiez-vous ? Que s’est-il passé ? Sur quelle page ?' : 'Décrivez votre idée ou votre question…'} value={message} maxLength={5000} onChange={(e) => setMessage(e.target.value)} />
        <Button className="rounded-xl" disabled={busy} onClick={send}>{busy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Envoyer</Button>
      </div>
      <div className="space-y-2">
        <h2 className="font-semibold">Mes envois</h2>
        {!rows.length && <p className="text-sm text-muted-foreground">Aucun envoi pour l’instant.</p>}
        {rows.map((r) => (
          <div key={r.id} className="rounded-xl border bg-card p-3 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <p className="font-medium text-sm"><EmojiIcon e={kindLabel(r.kind).icon} className="mr-1 h-4 w-4 text-primary" />{r.title}</p>
              <span className={`text-[11px] px-2 py-0.5 rounded-full ${FEEDBACK_STATUS[r.status]?.cls}`}>{FEEDBACK_STATUS[r.status]?.label}</span>
            </div>
            <p className="text-xs text-muted-foreground whitespace-pre-wrap">{r.message}</p>
            {r.admin_reply && <p className="text-xs rounded-lg bg-primary/10 p-2"><strong>Réponse FACELECT :</strong> {r.admin_reply}</p>}
            <p className="text-[11px] text-muted-foreground">{new Date(r.created_at).toLocaleDateString('fr-FR')}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
