import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { pawapay, predictProvider, refundDeposit } from '../_shared/pawapay.ts';

// Handles pawaPay deposit + payout callbacks. Never trusts the body: status is re-fetched from pawaPay.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const ok = () => new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  try {
    const body = await req.json().catch(() => ({}));
    const uuid = /^[0-9a-f-]{36}$/i;

    // ---------- PAYOUT ----------
    if (body.payoutId && uuid.test(body.payoutId)) {
      const r = await pawapay(`/v2/payouts/${body.payoutId}`);
      const st = r.json?.data?.status;
      if (st) {
        await admin.from('payment_requests').update({
          payout_status: st.toLowerCase(),
          payout_failure_reason: r.json?.data?.failureReason?.failureMessage || null,
        }).eq('pawapay_payout_id', body.payoutId);
        await admin.from('admin_withdrawals').update({
          status: st === 'COMPLETED' ? 'completed' : st === 'FAILED' ? 'failed' : 'submitted',
          failure_reason: r.json?.data?.failureReason?.failureMessage || null, updated_at: new Date().toISOString(),
        }).eq('pawapay_payout_id', body.payoutId);
        const { data: t } = await admin.from('money_transfers').select('*').eq('pawapay_payout_id', body.payoutId).maybeSingle();
        if (t && t.status !== 'refunded' && t.status !== 'completed') {
          let status = st === 'COMPLETED' ? 'completed' : st === 'FAILED' ? 'failed' : 'sending';
          let reason = r.json?.data?.failureReason?.failureMessage || null;
          if (st === 'FAILED') {
            const rf = await refundDeposit(t.pawapay_deposit_id, t.total_amount, t.currency);
            if (rf.ok) { status = 'refunded'; reason = `Envoi impossible, argent remboursé (${reason || 'erreur'})`; }
          }
          await admin.from('money_transfers').update({ payout_status: st.toLowerCase(), status, failure_reason: reason, updated_at: new Date().toISOString() }).eq('id', t.id);
        }
      }
      return ok();
    }

    // ---------- REFUND ---------- (status already recorded when the refund was requested)
    if (body.refundId) return ok();

    // ---------- DEPOSIT ----------
    if (!body.depositId || !uuid.test(body.depositId)) return new Response('missing id', { status: 400, headers: corsHeaders });
    const r = await pawapay(`/v2/deposits/${body.depositId}`);
    const d = r.json?.data;
    if (!d?.status) return ok();

    // Money transfer deposit?
    const { data: tr } = await admin.from('money_transfers').select('*').eq('pawapay_deposit_id', body.depositId).maybeSingle();
    if (tr) {
      if (tr.pawapay_payout_id || tr.status === 'completed') return ok();
      if (d.status !== 'COMPLETED') {
        if (d.status === 'FAILED') await admin.from('money_transfers').update({ status: 'failed', failure_reason: d.failureReason?.failureMessage || 'Paiement refusé' }).eq('id', tr.id);
        return ok();
      }
      try {
        const rec = await predictProvider(tr.recipient_phone);
        const payoutId = crypto.randomUUID();
        const p = await pawapay('/v2/payouts', 'POST', {
          payoutId, amount: String(tr.payout_amount ?? tr.amount), currency: tr.payout_currency || tr.currency,
          recipient: { type: 'MMO', accountDetails: { phoneNumber: rec.phoneNumber, provider: rec.provider } },
          customerMessage: 'FACELECT',
        });
        const okP = p.ok && p.json?.status !== 'REJECTED';
        let status = okP ? 'sending' : 'failed';
        let reason = p.json?.failureReason?.failureMessage || null;
        if (!okP) {
          const rf = await refundDeposit(body.depositId, d.amount ?? tr.total_amount, d.currency || tr.currency);
          if (rf.ok) { status = 'refunded'; reason = `Envoi impossible, argent remboursé (${reason || 'erreur'})`; }
        }
        await admin.from('money_transfers').update({
          pawapay_payout_id: payoutId, status, payout_status: okP ? 'submitted' : 'failed',
          failure_reason: reason, updated_at: new Date().toISOString(),
        }).eq('id', tr.id);
      } catch (e) {
        const rf = await refundDeposit(body.depositId, d.amount ?? tr.total_amount, d.currency || tr.currency);
        await admin.from('money_transfers').update({ status: rf.ok ? 'refunded' : 'failed', failure_reason: (e as Error).message }).eq('id', tr.id);
      }
      return ok();
    }

    const { data: pr } = await admin.from('payment_requests').select('*').eq('pawapay_deposit_id', body.depositId).maybeSingle();
    if (!pr) return ok();
    if (pr.status === 'completed') return ok(); // idempotent

    if (d.status !== 'COMPLETED') {
      const failed = d.status === 'FAILED';
      await admin.from('payment_requests').update({
        status: failed ? 'failed' : 'submitted',
        failure_reason: d.failureReason?.failureMessage || null,
      }).eq('id', pr.id);
      return ok();
    }

    await admin.from('payment_requests').update({ status: 'completed', completed_at: new Date().toISOString(), failure_reason: null }).eq('id', pr.id);

    // Side effects: debts / invoices
    if (pr.debt_id) {
      const { data: debt } = await admin.from('debts').select('paid_amount,total_amount').eq('id', pr.debt_id).maybeSingle();
      if (debt) {
        const newPaid = Number(debt.paid_amount || 0) + Number(pr.amount);
        const remaining = Math.max(0, Number(debt.total_amount) - newPaid);
        await admin.from('debts').update({ paid_amount: newPaid, remaining_amount: remaining, status: remaining <= 0 ? 'paid' : 'partial' }).eq('id', pr.debt_id);
      }
    }
    if (pr.invoice_id) await admin.from('invoices').update({ payment_status: 'paid' }).eq('id', pr.invoice_id);

    // Payout to the seller's Mobile Money
    try {
      const { data: profile } = await admin.from('profiles').select('payout_phone').eq('user_id', pr.user_id).maybeSingle();
      if (profile?.payout_phone) {
        const rec = await predictProvider(profile.payout_phone);
        const payoutId = crypto.randomUUID();
        const p = await pawapay('/v2/payouts', 'POST', {
          payoutId,
          amount: String(pr.payout_amount ?? pr.charged_amount),
          currency: pr.charged_currency || d.currency,
          recipient: { type: 'MMO', accountDetails: { phoneNumber: rec.phoneNumber, provider: rec.provider } },
          customerMessage: 'FACELECT',
        });
        await admin.from('payment_requests').update({
          pawapay_payout_id: payoutId,
          payout_phone: rec.phoneNumber,
          payout_status: p.ok && p.json?.status !== 'REJECTED' ? 'submitted' : 'failed',
          payout_failure_reason: p.json?.failureReason?.failureMessage || null,
        }).eq('id', pr.id);
      } else {
        await admin.from('payment_requests').update({ payout_status: 'failed', payout_failure_reason: 'Numéro de réception manquant' }).eq('id', pr.id);
      }
    } catch (e) {
      await admin.from('payment_requests').update({ payout_status: 'failed', payout_failure_reason: (e as Error).message }).eq('id', pr.id);
    }

    // Invoice email
    let autoEmail = true;
    if (pr.invoice_id) {
      const { data: inv } = await admin.from('invoices').select('auto_email_on_payment').eq('id', pr.invoice_id).maybeSingle();
      if (inv && (inv as any).auto_email_on_payment === false) autoEmail = false;
    }
    if (autoEmail) {
      fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/send-invoice-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}` },
        body: JSON.stringify({ paymentId: pr.id, invoiceId: pr.invoice_id }),
      }).catch(() => {});
    }
    return ok();
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
