import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { predictProvider } from '../_shared/pawapay.ts';

// Proves that the signed-in user owns a Mobile Money number before it can be debited by pawapay-transfer.
const Body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('send'), phone: z.string().min(8).max(20) }),
  z.object({ action: z.literal('confirm'), phone: z.string().min(8).max(20), code: z.string().regex(/^\d{6}$/) }),
]);
const GATEWAY_URL = 'https://connector-gateway.lovable.dev/twilio';
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

async function hash(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function twilio(path: string, init: RequestInit = {}) {
  const lovable = Deno.env.get('LOVABLE_API_KEY');
  const key = Deno.env.get('TWILIO_API_KEY');
  if (!lovable || !key) throw new Error("L'envoi de SMS n'est pas encore configuré");
  const resp = await fetch(`${GATEWAY_URL}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${lovable}`, 'X-Connection-Api-Key': key, ...(init.headers || {}) },
  });
  const body = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    console.error(`Twilio request failed [${resp.status}]`, JSON.stringify(body));
    throw new Error("Le SMS n'a pas pu être envoyé");
  }
  return body;
}

async function sendSms(to: string, text: string) {
  const params = new URLSearchParams({ To: `+${to}`, Body: text });
  const service = Deno.env.get('TWILIO_MESSAGING_SERVICE_SID');
  let from = Deno.env.get('TWILIO_FROM_NUMBER');
  if (service) params.set('MessagingServiceSid', service);
  else {
    if (!from) {
      const list = await twilio('/IncomingPhoneNumbers.json?PageSize=1');
      from = list?.incoming_phone_numbers?.[0]?.phone_number;
    }
    if (!from) throw new Error("Aucun numéro d'envoi SMS n'est configuré");
    params.set('From', from);
  }
  await twilio('/Messages.json', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params,
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const url = Deno.env.get('SUPABASE_URL');
    const anon = Deno.env.get('SUPABASE_ANON_KEY');
    const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !anon || !service) return json({ ok: false, error: 'Configuration indisponible' }, 500);
    const auth = req.headers.get('Authorization') || '';
    const userClient = createClient(url, anon, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await userClient.auth.getUser(auth.replace('Bearer ', ''));
    if (!user) return json({ ok: false, error: 'Non connecté' }, 401);

    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ ok: false, error: 'Demande invalide' }, 400);
    const input = parsed.data;
    const admin = createClient(url, service);

    let phone: string;
    try { phone = (await predictProvider(input.phone)).phoneNumber; }
    catch (e) { return json({ ok: false, error: (e as Error).message }, 400); }

    if (input.action === 'send') {
      const since15 = new Date(Date.now() - 15 * 60_000).toISOString();
      const since24 = new Date(Date.now() - 24 * 3600_000).toISOString();
      const [{ count: recent }, { count: daily }] = await Promise.all([
        admin.from('sender_phone_otps').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', since15),
        admin.from('sender_phone_otps').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', since24),
      ]);
      if ((recent ?? 0) >= 3 || (daily ?? 0) >= 10) return json({ ok: false, error: 'Trop de codes demandés. Réessayez plus tard.' }, 429);

      const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0');
      const { data: row, error } = await admin.from('sender_phone_otps').insert({
        user_id: user.id, phone_number: phone, code_hash: await hash(`${user.id}:${phone}:${code}:${service}`),
        expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
      }).select('id').single();
      if (error) return json({ ok: false, error: 'Code indisponible' }, 500);
      try { await sendSms(phone, `FACELECT : votre code de vérification est ${code}. Il expire dans 10 minutes. Ne le partagez avec personne.`); }
      catch (e) {
        await admin.from('sender_phone_otps').delete().eq('id', row.id);
        return json({ ok: false, error: (e as Error).message }, 502);
      }
      return json({ ok: true, phone });
    }

    const { data: otp } = await admin.from('sender_phone_otps').select('*')
      .eq('user_id', user.id).eq('phone_number', phone).is('consumed_at', null)
      .gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (!otp || otp.attempts >= 5) return json({ ok: false, error: 'Code expiré. Demandez un nouveau code.' }, 400);
    const expected = await hash(`${user.id}:${phone}:${input.code}:${service}`);
    if (expected !== otp.code_hash) {
      await admin.from('sender_phone_otps').update({ attempts: otp.attempts + 1 }).eq('id', otp.id);
      return json({ ok: false, error: 'Code incorrect' }, 400);
    }
    await admin.from('sender_phone_otps').update({ consumed_at: new Date().toISOString() }).eq('id', otp.id);
    const { error } = await admin.from('verified_sender_phones').upsert({ user_id: user.id, phone_number: phone, verified_at: new Date().toISOString() }, { onConflict: 'user_id,phone_number' });
    if (error) return json({ ok: false, error: 'Vérification non enregistrée' }, 500);
    return json({ ok: true, phone });
  } catch (e) {
    console.error('verify-sender-phone', e);
    return json({ ok: false, error: 'Vérification indisponible' }, 500);
  }
});
