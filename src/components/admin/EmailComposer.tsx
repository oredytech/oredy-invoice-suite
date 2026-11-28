import { useState } from 'react';
import RichTextEditor from '@/components/contracts/RichTextEditor';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';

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
  return (
    <div className="space-y-3">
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
