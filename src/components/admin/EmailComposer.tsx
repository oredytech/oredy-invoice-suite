import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import RichTextEditor from '@/components/contracts/RichTextEditor';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { UPDATE_RELEASES, releaseEmail, GUIDE_URL } from '@/config/updateReleases';

export type MailDraft = { subject: string; html: string; ctaLabel: string; ctaUrl: string };

const TEMPLATES: { name: string; subject: string; html: string }[] = [
  { name: 'Nouveautés', subject: 'FACELECT évolue : découvrez les nouveautés', html: '<h2>Quoi de neuf ?</h2><p>Bonjour,</p><p>Voici les dernières améliorations de FACELECT :</p><ul><li><p>Nouveauté 1</p></li><li><p>Nouveauté 2</p></li></ul><p>Merci de votre confiance,<br>L’équipe FACELECT</p>' },
  { name: 'Maintenance', subject: 'Maintenance programmée de FACELECT', html: '<p>Bonjour,</p><p>Une maintenance aura lieu le <strong>[date]</strong> de <strong>[heure]</strong> à <strong>[heure]</strong>. Le service pourra être momentanément indisponible.</p><p>Merci de votre compréhension,<br>L’équipe FACELECT</p>' },
  { name: 'Offre', subject: 'Une offre spéciale pour vous', html: '<h2>Offre spéciale</h2><p>Bonjour,</p><p>Profitez de <strong>[avantage]</strong> jusqu’au <strong>[date]</strong>.</p><p>L’équipe FACELECT</p>' },
  { name: 'Relance', subject: 'Vous nous manquez sur FACELECT', html: '<p>Bonjour,</p><p>Cela fait un moment ! Reconnectez-vous pour gérer vos factures, loyers et paiements Mobile Money en un seul endroit.</p><p>L’équipe FACELECT</p>' },
];

/** Preview frame; the server rebuilds the same frame from sanitized HTML. */
export function emailFrame(d: MailDraft) {
  const cta = d.ctaLabel && /^https:\/\//.test(d.ctaUrl) ? `<p style="text-align:center;margin:28px 0"><a href="${d.ctaUrl.replace(/"/g, '')}" style="background:#2563eb;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:bold">${d.ctaLabel.replace(/</g, '&lt;')}</a></p>` : '';
  return `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:24px;color:#1f2937"><div style="background:linear-gradient(90deg,#2563eb,#10b981);color:#fff;padding:16px 20px;border-radius:12px;font-weight:bold;font-size:20px"><img src="https://facelect.com/email/facelect-logo.png" alt="FACELECT" height="36" style="height:36px;width:auto;vertical-align:middle;margin-right:10px;border:0;background:#fff;border-radius:8px;padding:4px" /><span style="vertical-align:middle">FACELECT</span></div><div style="line-height:1.6;margin-top:20px">${d.html}</div>${cta}<p style="margin-top:32px;font-size:12px;color:#6b7280">Vous recevez ce message car vous avez un compte FACELECT.</p></div>`;
}

export function EmailComposer({ value, onChange }: { value: MailDraft; onChange: (d: MailDraft) => void }) {
  const [key, setKey] = useState(0);
  const [tab, setTab] = useState<'edit' | 'preview'>('edit');
  const [drafts, setDrafts] = useState<{ id: string; subject: string; html: string; cta_label: string; cta_url: string; updated_at: string }[]>([]);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const loadDrafts = async () => {
    const { data } = await supabase.from('admin_email_drafts').select('*').order('updated_at', { ascending: false }).limit(50);
    setDrafts(data || []);
  };
  useEffect(() => {
    (async () => {
      // Register one draft per release; the RPC keeps admin edits and remembers deletions.
      for (const r of UPDATE_RELEASES) {
        const { subject, html } = releaseEmail(r, window.location.origin);
        await supabase.rpc('ensure_update_email_draft', { p_release_id: r.releaseId, p_subject: subject, p_html: html, p_guide_url: GUIDE_URL });
      }
      loadDrafts();
    })();
  }, []);
  const saveDraft = async () => {
    if (!value.subject.trim() && !value.html.replace(/<[^>]+>/g, '').trim()) { toast.error('Brouillon vide'); return; }
    setSaving(true);
    const row = { subject: value.subject, html: value.html, cta_label: value.ctaLabel, cta_url: value.ctaUrl };
    const res = draftId
      ? await supabase.from('admin_email_drafts').update(row).eq('id', draftId).select('id').single()
      : await supabase.from('admin_email_drafts').insert(row).select('id').single();
    setSaving(false);
    if (res.error) { toast.error('Enregistrement impossible : ' + res.error.message); return; }
    setDraftId(res.data.id); toast.success('Brouillon enregistré'); loadDrafts();
  };
  const openDraft = (id: string) => {
    const d = drafts.find((x) => x.id === id); if (!d) return;
    onChange({ subject: d.subject, html: d.html, ctaLabel: d.cta_label, ctaUrl: d.cta_url }); setDraftId(d.id); setKey((k) => k + 1);
  };
  const deleteDraft = async () => {
    if (!draftId || !window.confirm('Supprimer ce brouillon ?')) return;
    const { error } = await supabase.from('admin_email_drafts').delete().eq('id', draftId);
    if (error) { toast.error(error.message); return; }
    setDraftId(null); toast.success('Brouillon supprimé'); loadDrafts();
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border p-2">
        <span className="text-xs text-muted-foreground">Brouillons :</span>
        <select aria-label="Brouillons" className="h-8 rounded-md border bg-background px-2 text-xs max-w-[220px]" value={draftId ?? ''} onChange={(e) => e.target.value ? openDraft(e.target.value) : setDraftId(null)}>
          <option value="">— Nouveau message —</option>
          {drafts.map((d) => <option key={d.id} value={d.id}>{(d.subject || 'Sans objet').slice(0, 40)} · {new Date(d.updated_at).toLocaleDateString('fr-FR')}</option>)}
        </select>
        <Button type="button" size="sm" className="h-8 text-xs" onClick={saveDraft} disabled={saving}>{saving ? 'Enregistrement…' : draftId ? 'Mettre à jour le brouillon' : 'Enregistrer le brouillon'}</Button>
        {draftId && <Button type="button" size="sm" variant="outline" className="h-8 text-xs" onClick={deleteDraft}>Supprimer</Button>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground">Modèles :</span>
        {TEMPLATES.map((t) => (
          <Button key={t.name} type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={() => {
            if (value.html.replace(/<[^>]+>/g, '').trim() && !window.confirm('Remplacer le message actuel ?')) return;
            onChange({ ...value, subject: t.subject, html: t.html }); setKey((k) => k + 1);
          }}>{t.name}</Button>
        ))}
      </div>
      <Input placeholder="Objet" value={value.subject} onChange={(e) => onChange({ ...value, subject: e.target.value })} maxLength={200} />
      <div className="flex gap-1">
        <Button type="button" size="sm" variant={tab === 'edit' ? 'default' : 'ghost'} onClick={() => setTab('edit')}>Écrire</Button>
        <Button type="button" size="sm" variant={tab === 'preview' ? 'default' : 'ghost'} onClick={() => setTab('preview')}>Aperçu</Button>
      </div>
      {tab === 'edit'
        ? <RichTextEditor key={key} content={value.html} onChange={(html) => onChange({ ...value, html })} />
        : <iframe title="Aperçu de l’email" className="w-full h-[480px] rounded-xl border bg-white" sandbox="" srcDoc={emailFrame(value)} />}
      <div className="grid sm:grid-cols-2 gap-2">
        <div><Label className="text-xs">Texte du bouton (optionnel)</Label><Input placeholder="Découvrir" value={value.ctaLabel} maxLength={60} onChange={(e) => onChange({ ...value, ctaLabel: e.target.value })} /></div>
        <div><Label className="text-xs">Lien du bouton (https://…)</Label><Input placeholder="https://facelect.com" value={value.ctaUrl} maxLength={500} onChange={(e) => onChange({ ...value, ctaUrl: e.target.value })} /></div>
      </div>
    </div>
  );
}
