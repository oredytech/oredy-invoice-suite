import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';

const SHWARY_BASE = 'https://api.shwary.com/api/v1';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const { paymentId, clientPhoneNumber, sandbox } = await req.json();
    if (!paymentId || !clientPhoneNumber) {
      return new Response(JSON.stringify({ error: 'paymentId & clientPhoneNumber required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: pr, error: prErr } = await admin
      .from('payment_requests')
      .select('*')
      .or(`id.eq.${paymentId},public_token.eq.${paymentId}`)
      .maybeSingle();
    if (prErr || !pr) {
      return new Response(JSON.stringify({ error: 'Demande de paiement introuvable' }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: profile } = await admin
      .from('profiles')
      .select('shwary_merchant_id, shwary_merchant_key, shwary_country, company_name')
      .eq('user_id', pr.user_id)
      .maybeSingle();

    if (!profile?.shwary_merchant_id || !profile?.shwary_merchant_key) {
      return new Response(JSON.stringify({ error: 'Le marchand n\'a pas configuré Shwary' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const country = (pr.country_code || profile.shwary_country || 'DRC').toUpperCase();
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const callbackUrl = `${supabaseUrl}/functions/v1/shwary-callback?id=${pr.id}`;

    const path = sandbox ? `/merchants/payment/sandbox/${country}` : `/merchants/payment/${country}`;
    const resp = await fetch(`${SHWARY_BASE}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-merchant-id': profile.shwary_merchant_id,
        'x-merchant-key': profile.shwary_merchant_key,
      },
      body: JSON.stringify({
        amount: Math.round(Number(pr.amount)),
        clientPhoneNumber,
        callbackUrl,
      }),
    });

    const tx = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const reason = tx?.message || tx?.error || `Shwary HTTP ${resp.status}`;
      await admin.from('payment_requests').update({
        status: 'failed',
        failure_reason: reason,
        client_phone: clientPhoneNumber,
      }).eq('id', pr.id);
      // Return 200 with structured failure so the client can show the real reason
      return new Response(JSON.stringify({ ok: false, error: reason, status: resp.status, details: tx }), {
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    await admin.from('payment_requests').update({
      status: tx.status || 'pending',
      shwary_tx_id: tx.id,
      shwary_reference_id: tx.referenceId,
      client_phone: clientPhoneNumber,
    }).eq('id', pr.id);

    return new Response(JSON.stringify({ ok: true, transaction: tx }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});