import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const url = new URL(req.url);
    const paymentId = url.searchParams.get('id');
    const body = await req.json().catch(() => ({}));

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const updates: Record<string, unknown> = {
      status: body.status || 'pending',
      failure_reason: body.failureReason || null,
      tx_hash: body.txHash || null,
      completed_at: body.completedAt || null,
    };
    if (body.id) updates.shwary_tx_id = body.id;

    let q = admin.from('payment_requests').update(updates);
    if (paymentId) {
      q = q.eq('id', paymentId);
    } else if (body.id) {
      q = q.eq('shwary_tx_id', body.id);
    } else {
      return new Response('missing id', { status: 400, headers: corsHeaders });
    }
    await q;

    // If completed and linked to a debt or invoice, record payment
    if (body.status === 'completed') {
      const { data: pr } = await admin
        .from('payment_requests')
        .select('*')
        .eq(paymentId ? 'id' : 'shwary_tx_id', paymentId || body.id)
        .maybeSingle();
      if (pr?.debt_id) {
        const { data: debt } = await admin.from('debts').select('paid_amount,total_amount').eq('id', pr.debt_id).maybeSingle();
        if (debt) {
          const newPaid = Number(debt.paid_amount || 0) + Number(pr.amount);
          const remaining = Math.max(0, Number(debt.total_amount) - newPaid);
          await admin.from('debts').update({
            paid_amount: newPaid,
            remaining_amount: remaining,
            status: remaining <= 0 ? 'paid' : 'partial',
          }).eq('id', pr.debt_id);
        }
      }
      if (pr?.invoice_id) {
        await admin.from('invoices').update({ payment_status: 'paid' }).eq('id', pr.invoice_id);
      }

      // Fire-and-forget: send invoice email to client via Resend, if enabled
      try {
        let autoEmail = true;
        if (pr?.invoice_id) {
          const { data: inv } = await admin.from('invoices')
            .select('auto_email_on_payment')
            .eq('id', pr.invoice_id).maybeSingle();
          if (inv && (inv as any).auto_email_on_payment === false) autoEmail = false;
        }
        if (autoEmail) {
        const fnUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/send-invoice-email`;
        fetch(fnUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
          },
          body: JSON.stringify({
            paymentId: paymentId || pr?.id,
            invoiceId: pr?.invoice_id,
          }),
        }).catch((err) => console.warn('send-invoice-email failed', err));
        }
      } catch (err) {
        console.warn('send-invoice-email dispatch error', err);
      }
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});