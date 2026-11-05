import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { fees, pickCurrency, convertAmount, msg, pawapay, predictProvider, providerEnabled } from '../_shared/pawapay.ts';

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const { paymentId, clientPhoneNumber } = await req.json();
    if (typeof paymentId !== 'string' || typeof clientPhoneNumber !== 'string' || clientPhoneNumber.length < 8) {
      return json({ ok: false, error: 'paymentId & clientPhoneNumber requis' }, 400);
    }
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

    const isUuid = /^[0-9a-f-]{36}$/i.test(paymentId);
    const { data: pr } = await admin.from('payment_requests').select('*')
      .or(isUuid ? `id.eq.${paymentId},public_token.eq.${paymentId}` : `public_token.eq.${paymentId}`)
      .maybeSingle();
    if (!pr) return json({ ok: false, error: 'Demande de paiement introuvable' }, 404);
    if (pr.status === 'completed') return json({ ok: false, error: 'Déjà payé' });

    const { data: profile } = await admin.from('profiles').select('payout_phone').eq('user_id', pr.user_id).maybeSingle();
    if (!profile?.payout_phone) {
      return json({ ok: false, error: "Le vendeur n'a pas encore indiqué son numéro Mobile Money de réception" });
    }

    let payer;
    try { payer = await predictProvider(clientPhoneNumber); } catch (e) {
      return json({ ok: false, error: (e as Error).message });
    }
    // Keep the invoice currency (USD stays USD, CDF stays CDF); convert only if the payer's country can't take it.
    const currency = pickCurrency(payer.country, pr.currency);
    const base = await convertAmount(Number(pr.amount), (pr.currency || currency), currency);
    const f = fees(base, currency);
    const net = f.net, commission = f.fees, total = f.total;

    // A collected deposit is not a successful seller payout. Check both legs first.
    const recipient = await predictProvider(profile.payout_phone);
    if (!(await providerEnabled(recipient.country, recipient.provider, 'PAYOUT', currency))) {
      return json({ ok: false, error: `Le versement en ${currency} au vendeur n'est pas autorisé sur le compte pawaPay de FACELECT. Aucun prélèvement lancé.` });
    }
    if (!(await providerEnabled(payer.country, payer.provider, 'DEPOSIT', currency))) {
      return json({ ok: false, error: `Le prélèvement en ${currency} sur ce réseau n'est pas autorisé par pawaPay. Aucun prélèvement lancé.` });
    }

    const depositId = crypto.randomUUID();
    const r = await pawapay('/v2/deposits', 'POST', {
      depositId,
      amount: String(total),
      currency,
      payer: { type: 'MMO', accountDetails: { phoneNumber: payer.phoneNumber, provider: payer.provider } },
      customerMessage: msg(pr.reference || 'FACELECT'),
      clientReferenceId: pr.id,
    });

    if (!r.ok || r.json?.status === 'REJECTED') {
      const reason = r.json?.failureReason?.failureMessage || `pawaPay HTTP ${r.status}`;
      await admin.from('payment_requests').update({ status: 'failed', failure_reason: reason, client_phone: clientPhoneNumber, provider: 'pawapay' }).eq('id', pr.id);
      return json({ ok: false, error: reason });
    }

    await admin.from('payment_requests').update({
      status: 'submitted', provider: 'pawapay', pawapay_deposit_id: depositId, failure_reason: null,
      client_phone: clientPhoneNumber, charged_amount: total, charged_currency: currency,
      commission_amount: commission, payout_amount: net,
    }).eq('id', pr.id);

    return json({ ok: true, depositId, chargedAmount: total, chargedCurrency: currency, commission });
  } catch (e) {
    return json({ ok: false, error: (e as Error).message }, 500);
  }
});
