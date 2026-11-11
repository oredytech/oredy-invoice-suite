import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';

const GATEWAY_URL = 'https://connector-gateway.lovable.dev/resend';
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const Body = z.object({ supplierId: z.string().uuid() });

// Sends the supplier invitation from no-reply@facelect.com (one recipient, triggered by the shop owner).
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
    if (!LOVABLE_API_KEY || !RESEND_API_KEY) return json({ error: 'Configuration email manquante' }, 500);
    const site = (Deno.env.get('PUBLIC_SITE_URL') || 'https://facelect.com').replace(/\/$/, '');
    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: 'Fournisseur invalide' }, 400);

    const userClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') || '' } },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: 'Session requise' }, 401);

    // RLS restricts this read to the shop owner's own suppliers.
    const { data: sup, error } = await userClient.from('suppliers').select('id, name, email, owner_id').eq('id', parsed.data.supplierId).maybeSingle();
    if (error) throw error;
    if (!sup || sup.owner_id !== user.id) return json({ error: 'Fournisseur introuvable' }, 404);
    const { data: prof } = await userClient.from('profiles').select('company_name, company_phone, company_email').eq('user_id', user.id).maybeSingle();
    const shop = prof?.company_name || 'Une boutique';
    const link = `${site}/fournisseur/rejoindre`;

    const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#111;background:#fff;padding:24px">
      <h2 style="color:#0e7490;margin:0 0 12px">${esc(shop)} vous invite comme fournisseur</h2>
      <p>Bonjour ${esc(sup.name)},</p>
      <p><strong>${esc(shop)}</strong> vous invite à déposer vos produits dans sa boutique via FACELECT.</p>
      <ul style="padding-left:18px;line-height:1.6">
        <li>Vous ajoutez vos produits et leurs quantités en quelques secondes ;</li>
        <li>la boutique valide la réception avant de les mettre en stock ;</li>
        <li>vous suivez vos ventes et recevez un résumé par email chaque jour où vos produits se vendent.</li>
      </ul>
      <p>Créez votre compte avec <strong>cette adresse email (${esc(sup.email)})</strong> pour être relié automatiquement.</p>
      <p style="text-align:center;margin:28px 0"><a href="${link}" style="background-color:#0891b2;color:#fff;padding:13px 26px;border-radius:12px;text-decoration:none;font-weight:bold">Ouvrir mon espace fournisseur</a></p>
      <p style="font-size:12px;color:#666">${esc(shop)}${prof?.company_phone ? ' · ' + esc(prof.company_phone) : ''}${prof?.company_email ? ' · ' + esc(prof.company_email) : ''}</p>
    </div>`;

    const r = await fetch(`${GATEWAY_URL}/emails`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${LOVABLE_API_KEY}`, 'X-Connection-Api-Key': RESEND_API_KEY },
      body: JSON.stringify({ from: 'FACELECT <no-reply@facelect.com>', to: [sup.email], subject: `${shop} vous invite à déposer vos produits`, html }),
    });
    if (!r.ok) {
      const t = await r.text();
      console.error(`Resend ${r.status}: ${t}`);
      return json({ error: 'Envoi de l’email impossible', status: r.status, details: t }, 502);
    }
    return json({ success: true });
  } catch (e) {
    console.error('notify-supplier error', e);
    return json({ error: (e as Error).message || 'Erreur' }, 500);
  }
});
