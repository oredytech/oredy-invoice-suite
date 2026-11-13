import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { fees, pickCurrency, convertAmount, msg, pawapay, predictProvider, providerEnabled } from '../_shared/pawapay.ts';

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

// The secret token from the payment link is the only way to start a payment (never the internal record id).
const Body = z.object({
  paymentToken: z.string().regex(/^[0-9a-f]{32}$/i),
  clientPhoneNumber: z.string().regex(/^\+?[0-9 ]{8,20}$/),
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ ok: false, error: 'Méthode non autorisée' }, 405);
  try {
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ ok: false, error: 'Lien de paiement et numéro valides requis' }, 400);
    const { paymentToken, clientPhoneNumber } = parsed.data;
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

    const { data: pr } = await admin.from('payment_requests').select('*').eq('public_token', paymentToken).maybeSingle();
    if (!pr) return json({ ok: false, error: 'Demande de paiement introuvable' }, 404);
    if (pr.status === 'completed') return json({ ok: false, error: 'Déjà payé' });
    if (pr.status === 'cancelled') return json({ ok: false, error: 'Ce lien de paiement a été annulé' });
    if (pr.status === 'submitted' && pr.pawapay_deposit_id) {
      return json({ ok: false, error: 'Un paiement est déjà en cours pour ce lien. Confirmez-le sur votre téléphone.' }, 409);
    }

    const { data: profile } = await admin.from('profiles').select('payout_phone, is_suspended').eq('user_id', pr.user_id).maybeSingle();
    if (profile?.is_suspended) return json({ ok: false, error: 'Ce vendeur ne peut pas recevoir de paiement pour le moment' });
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

    // Claim the request before calling pawaPay so two simultaneous clicks cannot start two debits.
    const depositId = crypto.randomUUID();
    const { data: claimed } = await admin.from('payment_requests').update({
      status: 'submitted', provider: 'pawapay', pawapay_deposit_id: depositId, failure_reason: null,
      client_phone: payer.phoneNumber, charged_amount: total, charged_currency: currency,
      commission_amount: commission, payout_amount: net,
    }).eq('id', pr.id).in('status', ['pending', 'failed', 'submitted']).is('completed_at', null)
      .or(pr.pawapay_deposit_id ? `pawapay_deposit_id.eq.${pr.pawapay_deposit_id}` : 'pawapay_deposit_id.is.null')
      .select('id').maybeSingle();
    if (!claimed) return json({ ok: false, error: 'Un paiement est déjà en cours pour ce lien.' }, 409);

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
      await admin.from('payment_requests').update({ status: 'failed', failure_reason: reason, pawapay_deposit_id: null })
        .eq('id', pr.id).eq('pawapay_deposit_id', depositId);
      return json({ ok: false, error: reason });
    }

    return json({ ok: true, chargedAmount: total, chargedCurrency: currency, commission });
  } catch (e) {
    console.error('pawapay-initiate error', e);
    return json({ ok: false, error: 'Paiement indisponible pour le moment' }, 500);
  }
});
