import { authenticateCronRequest } from '../_shared/cron-auth.ts';
import { sendInvoiceEmail } from '../_shared/invoiceEmail.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { reminderAmountDue, reminderMessage } from '../_shared/paymentReminderRules.ts';

// Rappels automatiques : envoie un email à chaque client dont la facture est
// impayée depuis au moins `reminder_days_threshold` jours (configurable par
// utilisateur), puis relance tous les `reminder_repeat_days` jours.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  // Daily scheduler (all accounts) or a signed-in user's "send now" (their own invoices only).
  let ownerId: string | null = null;
  const cronFailure = authenticateCronRequest(req);
  if (cronFailure) {
    const authorization = req.headers.get('Authorization') || '';
    const userClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authorization } },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return cronFailure;
    ownerId = user.id;
  }

  try {
    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    let profileQuery = admin
      .from('profiles')
      .select('user_id, auto_reminders_enabled, reminder_days_threshold, reminder_repeat_days, company_name')
      .eq('auto_reminders_enabled', true)
      .eq('is_suspended', false);
    if (ownerId) profileQuery = profileQuery.eq('user_id', ownerId);
    const { data: profiles, error: pErr } = await profileQuery;
    if (pErr) throw pErr;

    const now = new Date();
    let sent = 0, skipped = 0, errors = 0;
    const results: any[] = [];

    for (const prof of profiles || []) {
      const threshold = prof.reminder_days_threshold || 7;
      const repeat = prof.reminder_repeat_days || 7;
      const cutoff = new Date(now.getTime() - threshold * 86400000).toISOString();

      const cutoffDate = cutoff.slice(0, 10);
      const { data: invoices } = await admin
        .from('invoices')
        .select('id, invoice_number, client_id, client_name, total, advance_amount, currency, invoice_date, payment_status, document_type')
        .eq('user_id', prof.user_id)
        .eq('document_type', 'facture')
        .in('payment_status', ['unpaid', 'partial'])
        .lte('invoice_date', cutoffDate)
        .is('deleted_at', null);

      for (const inv of invoices || []) {
        // Rien à réclamer (avance couvrant le total) : pas de rappel
        if (reminderAmountDue(inv) <= 0) { skipped++; continue; }
        // Recipient : email du client (carnet d'adresses) sinon dernier lien PDF envoyé
        let clientEmail: string | null = null;
        if (inv.client_id) {
          const { data: cl } = await admin.from('clients').select('email').eq('id', inv.client_id).eq('user_id', prof.user_id).maybeSingle();
          clientEmail = (cl as any)?.email || null;
        }
        if (!clientEmail) {
          const { data: link } = await admin.from('pdf_links')
            .select('recipient_email')
            .eq('invoice_id', inv.id)
            .eq('user_id', prof.user_id)
            .not('recipient_email', 'is', null)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          clientEmail = (link as any)?.recipient_email || null;
        }
        if (!clientEmail) { skipped++; continue; }
        const daysOverdue = Math.floor((now.getTime() - new Date(inv.invoice_date).getTime()) / 86400000);

        // Anti-doublon : dernier envoi < repeat jours ?
        const { data: lastLog } = await admin
          .from('payment_reminders_log')
          .select('sent_at')
          .eq('invoice_id', inv.id)
          .eq('status', 'sent')
          .order('sent_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (lastLog) {
          const daysSinceLast = (now.getTime() - new Date(lastLog.sent_at).getTime()) / 86400000;
          if (daysSinceLast < repeat) { skipped++; continue; }
        }

        const message = reminderMessage(inv, daysOverdue);

        try {
          const res = await sendInvoiceEmail(admin, {
            invoiceId: inv.id,
            to: clientEmail,
            subject: `Rappel : Facture ${inv.invoice_number} impayée`,
            message,
          });
          if (!res.ok) throw new Error(res.error);
          await admin.from('payment_reminders_log').insert({
            user_id: prof.user_id,
            invoice_id: inv.id,
            days_overdue: daysOverdue,
            recipient_email: clientEmail,
            status: 'sent',
          });
          sent++;
          results.push({ invoice: inv.invoice_number, to: clientEmail, daysOverdue });
        } catch (e) {
          errors++;
          await admin.from('payment_reminders_log').insert({
            user_id: prof.user_id,
            invoice_id: inv.id,
            days_overdue: daysOverdue,
            recipient_email: clientEmail,
            status: 'failed',
            error_message: (e as Error).message,
          });
        }
      }
    }

    return new Response(JSON.stringify({ ok: true, sent, skipped, errors }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error('send-payment-reminders error', e);
    return new Response(JSON.stringify({ error: 'reminders_failed' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
