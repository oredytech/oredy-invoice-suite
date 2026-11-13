import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { pawapay, predictProvider, refundDeposit } from '../_shared/pawapay.ts';
import { sendInvoiceEmail } from '../_shared/invoiceEmail.ts';

// Handles pawaPay deposit + payout callbacks. Never trusts the body: status is re-fetched from pawaPay.
type Ctx = { note: string | null; status: string | null; error: string | null };
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const body = await req.json().catch(() => ({}));
  const type = body.payoutId ? 'payout' : body.refundId ? 'refund' : body.depositId ? 'deposit' : 'unknown';
  const ctx: Ctx = { note: null, status: body.status ?? null, error: null };
  const { data: logRow } = await admin.from('pawapay_callback_log').insert({
    event_type: type, pawapay_id: body.payoutId || body.refundId || body.depositId || null,
    pawapay_status: body.status ?? null, payload: body,
  }).select('id').maybeSingle();
  const res = await handle(body, ctx);
  const processing = res.status >= 500 ? 'error' : res.status >= 400 ? 'rejected' : ctx.error ? 'error' : ctx.note?.startsWith('Ignoré') ? 'ignored' : 'processed';
  if (logRow) await admin.from('pawapay_callback_log').update({
    processing_status: processing, pawapay_status: ctx.status, note: ctx.note, error: ctx.error,
  }).eq('id', logRow.id);
  return res;
});

async function handle(body: any, ctx: Ctx): Promise<Response> {
  const ok = (note?: string) => { if (note) ctx.note = note; return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }); };
  try {
    const uuid = /^[0-9a-f-]{36}$/i;

    // ---------- PAYOUT ----------
    if (body.payoutId && uuid.test(body.payoutId)) {
      const r = await pawapay(`/v2/payouts/${body.payoutId}`);
      const st = r.json?.data?.status;
      ctx.status = st || ctx.status;
      if (st === 'FAILED') ctx.error = r.json?.data?.failureReason?.failureMessage || 'Versement échoué';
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
          ctx.note = `Transfert → ${status}`;
        }
      }
      return ok(ctx.note || (st ? `Versement ${st}` : 'Ignoré : statut introuvable'));
    }

    // ---------- REFUND ---------- (status already recorded when the refund was requested)
    if (body.refundId) return ok('Remboursement reçu');

    // ---------- DEPOSIT ----------
    if (!body.depositId || !uuid.test(body.depositId)) { ctx.error = 'Identifiant manquant ou invalide'; return new Response('missing id', { status: 400, headers: corsHeaders }); }
    const r = await pawapay(`/v2/deposits/${body.depositId}`);
    const d = r.json?.data;
    if (!d?.status) return ok('Ignoré : dépôt introuvable chez pawaPay');
    ctx.status = d.status;
    if (d.status === 'FAILED') ctx.error = d.failureReason?.failureMessage || 'Paiement refusé';

    // Money transfer deposit?
    const { data: tr } = await admin.from('money_transfers').select('*').eq('pawapay_deposit_id', body.depositId).maybeSingle();
    if (tr) {
      if (tr.pawapay_payout_id || tr.status === 'completed') return ok('Ignoré : transfert déjà traité');
      if (d.status !== 'COMPLETED') {
        if (d.status === 'FAILED') await admin.from('money_transfers').update({ status: 'failed', failure_reason: d.failureReason?.failureMessage || 'Paiement refusé' }).eq('id', tr.id);
        return ok();
      }
      // The deposit must match what FACELECT asked for, otherwise nothing is paid out.
      if (d.currency && d.currency !== tr.currency || (d.amount != null && Number(d.amount) + 1e-9 < Number(tr.total_amount))) {
        ctx.error = 'Montant ou devise reçus différents de la demande';
        await admin.from('money_transfers').update({ status: 'failed', failure_reason: ctx.error }).eq('id', tr.id);
        return ok();
      }
      // Atomic claim: only one callback can launch the payout for this transfer.
      const payoutId = crypto.randomUUID();
      const { data: claimedTr } = await admin.from('money_transfers')
        .update({ pawapay_payout_id: payoutId, status: 'sending', updated_at: new Date().toISOString() })
        .eq('id', tr.id).is('pawapay_payout_id', null).not('status', 'in', '(completed,refunded)')
        .select('id').maybeSingle();
      if (!claimedTr) return ok('Ignoré : transfert déjà traité');
      try {
        const rec = await predictProvider(tr.recipient_phone);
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
        ctx.note = `Transfert : versement ${status}`;
        if (!okP) ctx.error = reason || 'Versement refusé';
      } catch (e) {
        ctx.error = (e as Error).message;
        const rf = await refundDeposit(body.depositId, d.amount ?? tr.total_amount, d.currency || tr.currency);
        await admin.from('money_transfers').update({ status: rf.ok ? 'refunded' : 'failed', failure_reason: (e as Error).message }).eq('id', tr.id);
      }
      return ok(ctx.note || 'Transfert mis à jour');
    }

    const { data: pr } = await admin.from('payment_requests').select('*').eq('pawapay_deposit_id', body.depositId).maybeSingle();
    if (!pr) return ok('Ignoré : aucune opération liée');
    if (pr.status === 'completed') return ok('Ignoré : paiement déjà traité');
    if (pr.status === 'cancelled') return ok('Ignoré : lien annulé');

    if (d.status !== 'COMPLETED') {
      const failed = d.status === 'FAILED';
      await admin.from('payment_requests').update({
        status: failed ? 'failed' : 'submitted',
        failure_reason: d.failureReason?.failureMessage || null,
      }).eq('id', pr.id);
      return ok(`Paiement → ${failed ? 'échoué' : 'en cours'}`);
    }

    // The confirmed deposit must match the amount and currency computed by FACELECT when the payment started.
    if (pr.charged_currency && d.currency && d.currency !== pr.charged_currency
      || (pr.charged_amount != null && d.amount != null && Number(d.amount) + 1e-9 < Number(pr.charged_amount))) {
      ctx.error = 'Montant ou devise reçus différents de la demande';
      await admin.from('payment_requests').update({ status: 'failed', failure_reason: ctx.error }).eq('id', pr.id).neq('status', 'completed');
      return ok();
    }
    // Atomic claim: only one callback can complete the request and launch the payout.
    const { data: claimedPr } = await admin.from('payment_requests')
      .update({ status: 'completed', completed_at: new Date().toISOString(), failure_reason: null })
      .eq('id', pr.id).neq('status', 'completed').is('pawapay_payout_id', null)
      .select('id').maybeSingle();
    if (!claimedPr) return ok('Ignoré : paiement déjà traité');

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
      if (!(Number(pr.payout_amount) > 0)) {
        await admin.from('payment_requests').update({ payout_status: 'failed', payout_failure_reason: 'Montant de versement manquant' }).eq('id', pr.id);
        ctx.error = 'Montant de versement manquant';
      } else if (profile?.payout_phone) {
        const rec = await predictProvider(profile.payout_phone);
        const payoutId = crypto.randomUUID();
        const p = await pawapay('/v2/payouts', 'POST', {
          payoutId,
          amount: String(pr.payout_amount),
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
        ctx.error = 'Numéro de réception manquant';
      }
    } catch (e) {
      ctx.error = (e as Error).message;
      await admin.from('payment_requests').update({ payout_status: 'failed', payout_failure_reason: (e as Error).message }).eq('id', pr.id);
    }

    // Invoice email
    let autoEmail = true;
    if (pr.invoice_id) {
      const { data: inv } = await admin.from('invoices').select('auto_email_on_payment').eq('id', pr.invoice_id).maybeSingle();
      if (inv && (inv as any).auto_email_on_payment === false) autoEmail = false;
    }
    if (autoEmail) {
      try { await sendInvoiceEmail(admin, { paymentId: pr.id, invoiceId: pr.invoice_id }); }
      catch (e) { console.error('invoice email failed', e); }
    }
    return ok('Paiement confirmé, versement lancé');
  } catch (e) {
    ctx.error = (e as Error).message;
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
}
