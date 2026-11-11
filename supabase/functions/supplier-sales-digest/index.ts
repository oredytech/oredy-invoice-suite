import { createClient } from 'npm:@supabase/supabase-js@2';
import { authenticateCronRequest } from '../_shared/cron-auth.ts';

const GATEWAY_URL = 'https://connector-gateway.lovable.dev/resend';
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });
const esc = (s: string) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const fmt = (n: number) => (Math.round(n * 100) / 100).toLocaleString('fr-FR');

type Row = { delivery_id: string; supplier_id: string; supplier_email: string; supplier_name: string; shop_name: string;
  shop_phone: string | null; shop_email: string | null; product_name: string; unit: string; received: number; sold: number;
  reported: number; sale_price: number | null; currency: string };

// Once a day: one summary email per supplier listing what sold since the last summary.
Deno.serve(async (req) => {
  const denied = authenticateCronRequest(req);
  if (denied) return denied;
  const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
  const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
  if (!LOVABLE_API_KEY || !RESEND_API_KEY) return json({ error: 'Configuration email manquante' }, 500);
  const site = (Deno.env.get('PUBLIC_SITE_URL') || 'https://facelect.com').replace(/\/$/, '');
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  const { data, error } = await admin.rpc('supplier_digest_rows');
  if (error) { console.error(error); return json({ error: error.message }, 500); }
  const groups = new Map<string, Row[]>();
  for (const r of (data || []) as Row[]) groups.set(r.supplier_id, [...(groups.get(r.supplier_id) || []), r]);

  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lubumbashi' }).format(new Date());
  let sent = 0, skipped = 0, failed = 0;
  for (const [supplierId, rows] of groups) {
    // Claim the day for this supplier: a second run the same day sends nothing.
    const { data: claim, error: claimErr } = await admin.from('supplier_digest_log')
      .insert({ supplier_id: supplierId, digest_date: today, recipient_email: rows[0].supplier_email }).select('id').maybeSingle();
    if (claimErr || !claim) { skipped++; continue; }

    const first = rows[0];
    const lines = rows.map(r => {
      const delta = r.sold - r.reported;
      const amount = r.sale_price != null ? `${fmt(delta * Number(r.sale_price))} ${esc(r.currency)}` : '—';
      return `<tr><td style="padding:8px;border-bottom:1px solid #eee">${esc(r.product_name)}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;text-align:center"><strong>${delta}</strong> ${esc(r.unit)}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;text-align:center">${r.sold} / ${r.received}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;text-align:center">${Math.max(0, r.received - r.sold)}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;text-align:right">${amount}</td></tr>`;
    }).join('');
    const html = `<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#111;background:#fff;padding:24px">
      <h2 style="color:#0e7490;margin:0 0 12px">Vos ventes chez ${esc(first.shop_name)}</h2>
      <p>Bonjour ${esc(first.supplier_name)},</p>
      <p>Voici les produits que vous avez déposés et qui se sont vendus depuis le dernier résumé :</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        <thead><tr style="background:#f0f9ff;text-align:left"><th style="padding:8px">Produit</th><th style="padding:8px">Vendus</th><th style="padding:8px">Total vendus / reçus</th><th style="padding:8px">Restant</th><th style="padding:8px;text-align:right">Montant des ventes</th></tr></thead>
        <tbody>${lines}</tbody>
      </table>
      <p style="text-align:center;margin:26px 0"><a href="${site}/fournisseur" style="background-color:#0891b2;color:#fff;padding:12px 24px;border-radius:12px;text-decoration:none;font-weight:bold">Voir le suivi de mes produits</a></p>
      <p style="font-size:12px;color:#666">${esc(first.shop_name)}${first.shop_phone ? ' · ' + esc(first.shop_phone) : ''}${first.shop_email ? ' · ' + esc(first.shop_email) : ''}</p>
    </div>`;

    const r = await fetch(`${GATEWAY_URL}/emails`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${LOVABLE_API_KEY}`, 'X-Connection-Api-Key': RESEND_API_KEY },
      body: JSON.stringify({ from: 'FACELECT <no-reply@facelect.com>', to: [first.supplier_email], subject: `Vos ventes du jour chez ${first.shop_name}`, html }),
    });
    if (!r.ok) {
      const t = await r.text();
      console.error(`Resend ${r.status}: ${t}`);
      await admin.from('supplier_digest_log').update({ status: 'failed', error_message: `${r.status}: ${t}`.slice(0, 500) }).eq('id', claim.id);
      failed++;
      continue;
    }
    for (const row of rows) await admin.from('supplier_deliveries').update({ reported_sold: row.sold }).eq('id', row.delivery_id).lt('reported_sold', row.sold);
    await admin.from('supplier_digest_log').update({ status: 'sent' }).eq('id', claim.id);
    sent++;
  }
  return json({ ok: true, suppliers: groups.size, sent, skipped, failed });
});
