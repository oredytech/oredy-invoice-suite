import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { reminderMilestone, renewalMessage, serviceTitle } from '../_shared/subscriptionReminderRules.ts';
const Input = z.object({ dispatchToken: z.string().uuid().optional(), subscriptionId: z.string().uuid().optional(), preview: z.boolean().optional(), testEmail: z.string().email().max(254).optional() }).strict();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
const esc = (value: string) => value.replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c] || c));
const safeUrl = (value: unknown): string => { try { const url = new URL(String(value)); return url.protocol === 'https:' ? url.toString() : ''; } catch { return ''; } };
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Méthode non autorisée' }, 405);
  try {
    const parsed = Input.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: 'Requête invalide' }, 400);
    const { dispatchToken, subscriptionId, preview, testEmail } = parsed.data;
    if (testEmail && (dispatchToken || preview)) return json({ error: 'Test invalide' }, 400);
    const url = Deno.env.get('SUPABASE_URL'), service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), anon = Deno.env.get('SUPABASE_ANON_KEY');
    if (!url || !service || !anon) return json({ error: 'Configuration indisponible' }, 500);
    const admin = createClient(url, service);
    let owner: string | null = null;
    if (dispatchToken) {
      if (preview || subscriptionId) return json({ error: 'Dispatch invalide' }, 400);
      const { data, error } = await admin.rpc('consume_subscription_dispatch', { p_id: dispatchToken });
      if (error || data !== true) return json({ error: 'Dispatch expiré ou non autorisé' }, 401);
    } else {
      // Manual verification is read-only and restricted to the signed-in owner's subscription.
      const authorization = req.headers.get('Authorization') || '';
      const client = createClient(url, anon, { global: { headers: { Authorization: authorization } } });
      const { data: { user } } = await client.auth.getUser(authorization.replace(/^Bearer /, ''));
      if (!user) return json({ error: 'Non connecté' }, 401);
      if ((!preview && !testEmail) || !subscriptionId) return json({ error: 'Aperçu d’un abonnement requis' }, 403);
      owner = user.id;
    }
    const site = safeUrl(Deno.env.get('PUBLIC_SITE_URL') || 'https://facelect.com');
    if (!site) return json({ error: 'Adresse du site invalide' }, 500);
    const base = site.replace(/\/$/, '');
    let query = admin.from('subscriptions').select('*').eq('is_active', true);
    if (owner) query = query.eq('user_id', owner).eq('id', subscriptionId);
    const { data: subscriptions, error: subError } = await query;
    if (subError) throw subError;
    const today = new Date().toISOString().slice(0, 10);
    let sent = 0, skipped = 0, failed = 0;
    const previews: unknown[] = [];
    for (const sub of subscriptions || []) {
      const milestone = reminderMilestone(sub.next_due_date, today);
      if (!milestone && !preview && !testEmail) { skipped++; continue; }
      const [{ data: profile, error: profileError }, { data: client, error: clientError }, { data: logo }] = await Promise.all([
        admin.from('profiles').select('company_name,company_email,company_phone,company_website,company_address,rccm,id_nat,tax_number,vat_number,is_suspended').eq('user_id', sub.user_id).maybeSingle(),
        sub.client_id ? admin.from('clients').select('email').eq('id', sub.client_id).eq('user_id', sub.user_id).is('deleted_at', null).maybeSingle() : Promise.resolve({ data: null, error: null }),
        admin.from('document_templates').select('logo_url').eq('user_id', sub.user_id).eq('is_default', true).limit(1).maybeSingle(),
      ]);
      if (profileError || clientError) throw profileError || clientError;
      if (profile?.is_suspended) { skipped++; continue; }
      const company = profile?.company_name || 'FACELECT';
      const contacts = [profile?.company_phone, profile?.company_email, profile?.company_website, profile?.company_address, profile?.rccm ? `RCCM : ${profile.rccm}` : '', profile?.id_nat ? `ID NAT : ${profile.id_nat}` : '', profile?.tax_number ? `N° fiscal : ${profile.tax_number}` : '', profile?.vat_number ? `TVA : ${profile.vat_number}` : ''].filter((s): s is string => !!s);
      if (preview) { previews.push({ subscriptionId: sub.id, service: serviceTitle(sub.service_name, sub.service_instance), dueDate: sub.next_due_date, milestone, recipientEmail: client?.email || null, company, contacts, logoUrl: safeUrl(logo?.logo_url), paymentUrl: `${base}/pay/(créé lors du rappel)` }); continue; }
      if (testEmail) {
        // Owner-triggered test: sent to the chosen address, not logged, so real scheduled reminders are unaffected.
        const gatewayKey = Deno.env.get('LOVABLE_API_KEY'), resendKey = Deno.env.get('RESEND_API_KEY');
        if (!gatewayKey || !resendKey) return json({ error: 'Envoi email non configuré' }, 500);
        const token = crypto.randomUUID().replace(/-/g, '');
        const { error } = await admin.from('payment_requests').insert({ user_id: sub.user_id, public_token: token, amount: sub.amount, currency: sub.currency, reference: `ABO-${sub.id}-${sub.next_due_date}-TEST`, description: `Renouvellement ${serviceTitle(sub.service_name, sub.service_instance)} — ${sub.client_name}`, recipient_name: sub.client_name });
        if (error) throw error;
        const paymentUrl = `${base}/pay/${token}`;
        const text = renewalMessage({ company, service: sub.service_name, instance: sub.service_instance, frequency: sub.frequency, due: sub.next_due_date, amount: Number(sub.amount), currency: sub.currency, paymentUrl, contacts });
        const logoUrl = safeUrl(logo?.logo_url);
        const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:24px">${logoUrl ? `<img src="${esc(logoUrl)}" alt="${esc(company)}" style="max-width:180px;max-height:80px"/>` : ''}<p style="white-space:pre-line">${esc(text)}</p><p><a href="${esc(paymentUrl)}">Payer mon renouvellement</a></p></div>`;
        const response = await fetch('https://connector-gateway.lovable.dev/resend/emails', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${gatewayKey}`, 'X-Connection-Api-Key': resendKey }, body: JSON.stringify({ from: 'FACELECT <no-reply@facelect.com>', to: [testEmail], subject: `Renouvellement : ${serviceTitle(sub.service_name, sub.service_instance)}`, text, html }) });
        const body = await response.text();
        if (!response.ok) return json({ error: `Resend ${response.status}`, details: body }, 502);
        return json({ ok: true, sent: 1, service: serviceTitle(sub.service_name, sub.service_instance), dueDate: sub.next_due_date, paymentUrl, provider: JSON.parse(body) });
      }
      const recipient = z.string().email().safeParse(client?.email);
      if (!recipient.success) { skipped++; continue; }
      // Unique claim before side effects; retries reuse the same payment token and provider idempotency key.
      const { data: claim, error: claimError } = await admin.from('subscription_reminders_log').insert({ user_id: sub.user_id, subscription_id: sub.id, due_date: sub.next_due_date, milestone, recipient_email: recipient.data, status: 'processing' }).select('*').single();
      let log = claim;
      if (claimError) {
        if (claimError.code !== '23505') throw claimError;
        const { data: previous, error } = await admin.from('subscription_reminders_log').select('*').eq('subscription_id', sub.id).eq('due_date', sub.next_due_date).eq('milestone', milestone).single();
        if (error) throw error;
        if (previous.status === 'sent' || (previous.status === 'processing' && Date.now() - new Date(previous.updated_at).getTime() < 600000)) { skipped++; continue; }
        const { data: retry, error: retryError } = await admin.from('subscription_reminders_log').update({ status: 'processing', updated_at: new Date().toISOString() }).eq('id', previous.id).eq('updated_at', previous.updated_at).select('*').maybeSingle();
        if (retryError) throw retryError;
        if (!retry) { skipped++; continue; }
        log = retry;
      }
      if (!log) { skipped++; continue; }
      try {
        const gatewayKey = Deno.env.get('LOVABLE_API_KEY'), resendKey = Deno.env.get('RESEND_API_KEY');
        if (!gatewayKey || !resendKey) throw new Error('Envoi email non configuré');
        // Persist deterministic token first so interrupted runs cannot create untracked requests.
        const token = log.payment_token || crypto.randomUUID().replace(/-/g, '');
        const { error: tokenError } = await admin.from('subscription_reminders_log').update({ payment_token: token }).eq('id', log.id);
        if (tokenError) throw tokenError;
        const { data: existing, error: existingError } = await admin.from('payment_requests').select('public_token').eq('public_token', token).maybeSingle();
        if (existingError) throw existingError;
        if (!existing) {
          const { error } = await admin.from('payment_requests').insert({ user_id: sub.user_id, public_token: token, amount: sub.amount, currency: sub.currency, reference: `ABO-${sub.id}-${sub.next_due_date}`, description: `Renouvellement ${serviceTitle(sub.service_name, sub.service_instance)} — ${sub.client_name}`, recipient_name: sub.client_name });
          if (error) throw error;
        }
        const paymentUrl = `${base}/pay/${token}`;
        const text = renewalMessage({ company, service: sub.service_name, instance: sub.service_instance, frequency: sub.frequency, due: sub.next_due_date, amount: Number(sub.amount), currency: sub.currency, paymentUrl, contacts });
        const logoUrl = safeUrl(logo?.logo_url);
        const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:24px">${logoUrl ? `<img src="${esc(logoUrl)}" alt="${esc(company)}" style="max-width:180px;max-height:80px"/>` : ''}<p style="white-space:pre-line">${esc(text)}</p><p><a href="${esc(paymentUrl)}">Payer mon renouvellement</a></p></div>`;
        const response = await fetch('https://connector-gateway.lovable.dev/resend/emails', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${gatewayKey}`, 'X-Connection-Api-Key': resendKey, 'Idempotency-Key': `subscription-${log.id}` }, body: JSON.stringify({ from: 'FACELECT <no-reply@facelect.com>', to: [recipient.data], ...(profile?.company_email && z.string().email().safeParse(profile.company_email).success ? { reply_to: profile.company_email } : {}), subject: `Renouvellement : ${serviceTitle(sub.service_name, sub.service_instance)}`, text, html }) });
        if (!response.ok) throw new Error(`Resend ${response.status}: ${await response.text()}`);
        const { error } = await admin.from('subscription_reminders_log').update({ status: 'sent', error_message: null, updated_at: new Date().toISOString() }).eq('id', log.id);
        if (error) throw error;
        await admin.from('notifications').insert({ user_id: sub.user_id, subscription_id: sub.id, title: 'Rappel de renouvellement envoyé', message: `${serviceTitle(sub.service_name, sub.service_instance)} — ${sub.client_name} : ${paymentUrl}`, type: 'reminder' });
        sent++;
      } catch (error) {
        failed++;
        await admin.from('subscription_reminders_log').update({ status: 'failed', error_message: (error as Error).message, updated_at: new Date().toISOString() }).eq('id', log.id);
      }
    }
    return json({ ok: true, sent, skipped, failed, ...(preview ? { previews } : {}) });
  } catch (error) { return json({ error: (error as Error).message }, 500); }
});
