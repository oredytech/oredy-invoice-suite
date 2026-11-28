import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { FEEDBACK_KINDS, FEEDBACK_STATUS, kindLabel } from '@/lib/feedback';

type Row = { id: string; kind: string; title: string; message: string; status: string; admin_reply: string | null; user_email: string | null; page: string | null; created_at: string };

export function FeedbackAdmin() {
  const [rows, setRows] = useState<Row[]>([]);
  const [kind, setKind] = useState('all');
  const [status, setStatus] = useState('open');
  const [replies, setReplies] = useState<Record<string, string>>({});
  const load = async () => {
    const { data, error } = await supabase.from('feedback').select('*').order('created_at', { ascending: false }).limit(500);
    if (error) toast.error('Chargement impossible');
    setRows((data as Row[]) || []);
  };
  useEffect(() => { load(); }, []);
  const update = async (r: Row, patch: Partial<Row>) => {
    const { error } = await supabase.from('feedback').update(patch).eq('id', r.id);
    if (error) return toast.error('Mise à jour impossible');
    toast.success('Enregistré'); load();
  };
  const list = rows.filter((r) => (kind === 'all' || r.kind === kind) && (status === 'all' || (status === 'open' ? ['new', 'in_progress'].includes(r.status) : r.status === status)));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {[['all', 'Tous'], ...FEEDBACK_KINDS.map((k) => [k.key, `${k.icon} ${k.label}`])].map(([v, l]) => (
          <Button key={v} size="sm" variant={kind === v ? 'default' : 'outline'} onClick={() => setKind(v)}>{l} ({v === 'all' ? rows.length : rows.filter((r) => r.kind === v).length})</Button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {[['open', 'À traiter'], ['all', 'Tous statuts'], ...Object.entries(FEEDBACK_STATUS).map(([k, v]) => [k, v.label])].map(([v, l]) => (
          <Button key={v} size="sm" variant={status === v ? 'secondary' : 'ghost'} onClick={() => setStatus(v)}>{l}</Button>
        ))}
      </div>
      {!list.length && <p className="text-sm text-muted-foreground">Aucun retour.</p>}
      {list.map((r) => (
        <div key={r.id} className="rounded-xl border bg-card p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium text-sm">{kindLabel(r.kind).icon} {r.title}</p>
            <span className={`text-[11px] px-2 py-0.5 rounded-full ${FEEDBACK_STATUS[r.status]?.cls}`}>{FEEDBACK_STATUS[r.status]?.label}</span>
          </div>
          <p className="text-sm whitespace-pre-wrap">{r.message}</p>
          <p className="text-[11px] text-muted-foreground">{r.user_email} · {new Date(r.created_at).toLocaleString('fr-FR')}{r.page ? ` · ${r.page}` : ''}</p>
          <Textarea rows={2} placeholder="Réponse visible par l’utilisateur…" value={replies[r.id] ?? r.admin_reply ?? ''} maxLength={2000} onChange={(e) => setReplies({ ...replies, [r.id]: e.target.value })} />
          <div className="flex flex-wrap gap-2">
            {Object.entries(FEEDBACK_STATUS).map(([k, v]) => (
              <Button key={k} size="sm" variant={r.status === k ? 'default' : 'outline'} onClick={() => update(r, { status: k, admin_reply: (replies[r.id] ?? r.admin_reply ?? '').trim() || null })}>{v.label}</Button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
