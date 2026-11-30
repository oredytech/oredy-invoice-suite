import { authenticateCronRequest } from '../_shared/cron-auth.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { guaranteeCoversDate, guaranteeSchedule } from '../_shared/rentalGuarantee.ts';

// Rappels de loyer automatiques (quotidien) :
// - "before" : 3 jours avant l'échéance du mois en cours (une fois par période)
// - "overdue" : dès le lendemain de l'échéance, puis tous les 7 jours tant que c'est impayé
const BEFORE_DAYS = 3;
const OVERDUE_REPEAT = 7;
const GATEWAY_URL = 'https://connector-gateway.lovable.dev/resend';

const pad = (n: number) => String(n).padStart(2, '0');
const key = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
const dueOf = (k: string, day: number) => {
  const [y, m] = k.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1, Math.min(Math.max(1, day), last)));
};
const label = (k: string) => {
  const [y, m] = k.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
};
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
const headerSafe = (v: unknown) => String(v ?? '').replace(/[<>"\r\n]/g, '').trim().slice(0, 80);
const money = (a: number, c: string) => `${Number(a).toLocaleString('fr-FR')} ${c}`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  // Scheduled task only: reject any caller without the scheduler credential.
  const authFailure = authenticateCronRequest(req);
  if (authFailure) return authFailure;
  const json = (b: unknown, status = 200) =>
    new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  try {
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
    if (!LOVABLE_API_KEY || !RESEND_API_KEY) return json({ error: 'email_not_configured' }, 500);
    const site = Deno.env.get('PUBLIC_SITE_URL') || 'https://facelect.com';
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

    const now = new Date();
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const { data: leases, error } = await admin.from('leases')
      .select('id, user_id, property_id, tenant_name, tenant_email, tenant_phone, rent_amount, currency, due_day, start_date, end_date, public_token, guarantee_months, rent_paid_on')
      .eq('status', 'active');
    if (error) throw error;

    let sent = 0, skipped = 0, errors = 0;
    for (const l of leases || []) {
      const schedule = guaranteeSchedule(l);
      const dueDay = schedule.dueDay || l.due_day;
      const { data: paidRows } = await admin.from('rent_payments').select('period').eq('lease_id', l.id);
      const paid = new Set((paidRows || []).map((p: any) => p.period));
      const start = new Date(l.start_date + 'T00:00:00Z');
      const end = l.end_date ? new Date(l.end_date + 'T00:00:00Z') : null;

      // Périodes impayées échues + période à venir
      const overdue: string[] = [];
      const cur = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
      while (cur <= today && (!end || cur <= end)) {
        const k = key(cur);
        const due = dueOf(k, dueDay);
        if (!paid.has(k) && !guaranteeCoversDate(l, due.toISOString().slice(0, 10)) && due < today) overdue.push(k);
        cur.setUTCMonth(cur.getUTCMonth() + 1);
      }
      let kind: 'before' | 'overdue' | null = null;
      let period = '';
      let months = 1;
      if (overdue.length) {
        kind = 'overdue'; period = overdue[overdue.length - 1]; months = overdue.length;
      } else {
        // prochaine échéance (mois courant ou suivant)
        for (const offset of [0, 1]) {
          const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + offset, 1));
          const k = key(d);
          if (paid.has(k) || d < new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1))) continue;
          if (end && d > end) continue;
          if (guaranteeCoversDate(l, dueOf(k, dueDay).toISOString().slice(0, 10))) continue;
          const diff = Math.round((dueOf(k, dueDay).getTime() - today.getTime()) / 86400000);
          if (diff >= 0 && diff <= BEFORE_DAYS) { kind = 'before'; period = k; }
          break;
        }
      }
      if (!kind) { skipped++; continue; }

      // Landlord alert on overdue rent (email + in-app), once every 7 days
      if (kind === 'overdue') {
        const { data: lastL } = await admin.from('rent_reminders_log').select('sent_at')
          .eq('lease_id', l.id).eq('kind', 'landlord_overdue').eq('status', 'sent').order('sent_at', { ascending: false }).limit(1).maybeSingle();
        const daysL = lastL ? (now.getTime() - new Date((lastL as any).sent_at).getTime()) / 86400000 : 999;
        if (daysL >= OVERDUE_REPEAT - 0.1) {
          const { data: owner } = await admin.auth.admin.getUserById(l.user_id);
          const ownerEmail = owner?.user?.email;
          const { data: propL } = await admin.from('properties').select('name').eq('id', l.property_id).maybeSingle();
          const amt = money(Number(l.rent_amount) * months, l.currency);
          const pname = (propL as any)?.name || 'votre bien';
          const waText = encodeURIComponent(`Bonjour ${l.tenant_name || ''}, votre loyer pour « ${pname} » est en retard (${months} mois, ${amt}). Merci de régulariser : ${site}/loyer/${l.public_token}`);
          const phone = String(l.tenant_phone || '').replace(/\D/g, '');
          const waUrl = phone ? `https://wa.me/${phone}?text=${waText}` : null;
          await admin.from('notifications').insert({ user_id: l.user_id, title: 'Loyer en retard', message: `${l.tenant_name} — ${pname} : ${months} mois impayé(s), ${amt}`, type: 'rent_overdue', related_id: l.id });
          let st = 'sent', err: string | null = null;
          if (ownerEmail) {
            const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#111">
              <p>Bonjour,</p><p>Le loyer de <strong>${esc(l.tenant_name)}</strong> pour « ${esc(pname)} » est en retard : <strong>${months} mois</strong>, soit <strong>${amt}</strong>.</p>
              ${l.tenant_email ? '<p>Un rappel avec lien de paiement Mobile Money a été envoyé automatiquement au locataire par email.</p>' : ''}
              ${waUrl ? `<p style="text-align:center;margin:24px 0"><a href="${waUrl}" style="background:#16a34a;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:bold">Relancer sur WhatsApp</a></p>` : ''}
              <p><a href="${site}/rentals">Ouvrir mes loyers dans FACELECT</a></p></div>`;
            const r = await fetch(`${GATEWAY_URL}/emails`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${LOVABLE_API_KEY}`, 'X-Connection-Api-Key': RESEND_API_KEY },
              body: JSON.stringify({ from: 'FACELECT <no-reply@facelect.com>', to: [ownerEmail], subject: `Loyer en retard : ${headerSafe(l.tenant_name)} (${months} mois)`, html }) });
            if (!r.ok) { st = 'failed'; err = `Resend ${r.status}: ${await r.text()}`; }
          }
          await admin.from('rent_reminders_log').insert({ user_id: l.user_id, lease_id: l.id, period, kind: 'landlord_overdue', recipient_email: ownerEmail || null, status: st, error_message: err });
        }
      }
      if (!l.tenant_email) { skipped++; continue; }

      const { data: last } = await admin.from('rent_reminders_log').select('sent_at')
        .eq('lease_id', l.id).eq('kind', kind).eq('status', 'sent')
        .order('sent_at', { ascending: false }).limit(1).maybeSingle();
      if (last) {
        const days = (now.getTime() - new Date(last.sent_at).getTime()) / 86400000;
        if (kind === 'before' ? days < BEFORE_DAYS + 1 : days < OVERDUE_REPEAT - 0.1) { skipped++; continue; }
      }

      const [{ data: prop }, { data: prof }, { data: prToken }] = await Promise.all([
        admin.from('properties').select('name').eq('id', l.property_id).maybeSingle(),
        admin.from('profiles').select('company_name, email').eq('user_id', l.user_id).maybeSingle(),
        admin.rpc('create_lease_payment_request', { p_token: l.public_token, p_months: Math.min(months, 12) }),
      ]);
      const payUrl = prToken ? `${site}/pay/${prToken}` : null;
      const portalUrl = `${site}/loyer/${l.public_token}`;
      const company = (prof as any)?.company_name || 'Votre bailleur';
      const amount = Number(l.rent_amount) * months;
      const due = dueOf(period, dueDay).toLocaleDateString('fr-FR', { timeZone: 'UTC' });

      const subject = kind === 'before'
        ? `Rappel : loyer de ${label(period)} à payer avant le ${due}`
        : `Loyer en retard : ${months} mois impayé(s)`;
      const intro = kind === 'before'
        ? `Votre loyer de <strong>${label(period)}</strong> pour « ${esc((prop as any)?.name || 'votre logement')} » (<strong>${money(amount, l.currency)}</strong>) arrive à échéance le <strong>${due}</strong>.`
        : `Nous n'avons pas encore reçu le paiement de <strong>${months} mois</strong> de loyer pour « ${esc((prop as any)?.name || 'votre logement')} », soit <strong>${money(amount, l.currency)}</strong>. Merci de régulariser au plus vite.`;
      const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#111">
        <p>Bonjour ${esc(l.tenant_name || '')},</p><p>${intro}</p>
        ${payUrl ? `<p style="text-align:center;margin:28px 0"><a href="${payUrl}" style="background:#0f766e;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:bold">Payer par Mobile Money</a></p>
        <p style="font-size:13px">Lien de paiement : <a href="${payUrl}">${payUrl}</a></p>` : ''}
        <p style="font-size:13px">Votre espace locataire (bail, quittances) : <a href="${portalUrl}">${portalUrl}</a></p>
        <p>Cordialement,<br/>${esc(company)}</p></div>`;

      try {
        const res = await fetch(`${GATEWAY_URL}/emails`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${LOVABLE_API_KEY}`, 'X-Connection-Api-Key': RESEND_API_KEY },
          body: JSON.stringify({
            from: `${headerSafe(company) || 'FACELECT'} <no-reply@facelect.com>`,
            ...((prof as any)?.email ? { reply_to: (prof as any).email } : {}),
            to: [l.tenant_email], subject, html,
          }),
        });
        if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
        await admin.from('rent_reminders_log').insert({ user_id: l.user_id, lease_id: l.id, period, kind, recipient_email: l.tenant_email });
        sent++;
      } catch (e) {
        errors++;
        await admin.from('rent_reminders_log').insert({ user_id: l.user_id, lease_id: l.id, period, kind, recipient_email: l.tenant_email, status: 'failed', error_message: (e as Error).message });
      }
    }
    return json({ ok: true, sent, skipped, errors });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
