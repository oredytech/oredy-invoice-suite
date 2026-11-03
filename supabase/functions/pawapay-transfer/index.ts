import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { fees, pickCurrency, msg, pawapay, predictProvider } from '../_shared/pawapay.ts';

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

// Money transfer: debit the sender's Mobile Money (amount + fees), then pay the recipient (see pawapay-callback).
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const auth = req.headers.get('Authorization') || '';
    const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await userClient.auth.getUser(auth.replace('Bearer ', ''));
    if (!user) return json({ ok: false, error: 'Non connecté' }, 401);

    const body = await req.json().catch(() => ({}));
    const { senderPhone, recipientPhone, recipientName, currency: cur, preview } = body;
    const amount = Number(body.amount);
    if (typeof senderPhone !== 'string' || typeof recipientPhone !== 'string' || senderPhone.length < 8 || recipientPhone.length < 8 || !(amount > 0) || amount > 100000000) {
      return json({ ok: false, error: 'Numéros et montant valides requis' }, 400);
    }
    let sender, rec;
    try { sender = await predictProvider(senderPhone); rec = await predictProvider(recipientPhone); }
    catch (e) { return json({ ok: false, error: (e as Error).message }); }
    if (sender.country !== rec.country) return json({ ok: false, error: 'Les deux numéros doivent être du même pays' });
    const currency = pickCurrency(sender.country, cur);
    if (cur && currency !== String(cur).toUpperCase()) return json({ ok: false, error: `Devise ${cur} non disponible pour ce pays` });
    const f = fees(amount, currency);
    if (preview) return json({ ok: true, ...f, currency });

    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const depositId = crypto.randomUUID();
    const { data: tr, error } = await admin.from('money_transfers').insert({
      user_id: user.id, sender_phone: sender.phoneNumber, recipient_phone: rec.phoneNumber,
      recipient_name: typeof recipientName === 'string' ? recipientName.slice(0, 80) : null,
      amount: f.net, currency, fee_amount: f.fees, total_amount: f.total, status: 'submitted', pawapay_deposit_id: depositId,
    }).select().single();
    if (error) return json({ ok: false, error: error.message }, 500);

    const r = await pawapay('/v2/deposits', 'POST', {
      depositId, amount: String(f.total), currency,
      payer: { type: 'MMO', accountDetails: { phoneNumber: sender.phoneNumber, provider: sender.provider } },
      customerMessage: msg('FACELECT Transfert'), clientReferenceId: tr.id,
    });
    if (!r.ok || r.json?.status === 'REJECTED') {
      const reason = r.json?.failureReason?.failureMessage || `pawaPay HTTP ${r.status}`;
      await admin.from('money_transfers').update({ status: 'failed', failure_reason: reason }).eq('id', tr.id);
      return json({ ok: false, error: reason });
    }
    return json({ ok: true, id: tr.id, ...f, currency });
  } catch (e) {
    return json({ ok: false, error: (e as Error).message }, 500);
  }
});
