import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';

// Rappels automatiques : envoie un email à chaque client dont la facture est
// impayée depuis au moins `reminder_days_threshold` jours (configurable par
// utilisateur), puis relance tous les `reminder_repeat_days` jours.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: profiles, error: pErr } = await admin
      .from('profiles')
      .select('user_id, auto_reminders_enabled, reminder_days_threshold, reminder_repeat_days, company_name')
      .eq('auto_reminders_enabled', true);
    if (pErr) throw pErr;

    const now = new Date();
    let sent = 0, skipped = 0, errors = 0;
    const results: any[] = [];

    for (const prof of profiles || []) {
      const threshold = prof.reminder_days_threshold || 7;
      const repeat = prof.reminder_repeat_days || 7;
      const cutoff = new Date(now.getTime() - threshold * 86400000).toISOString();

      const { data: invoices } = await admin
        .from('invoices')
        .select('id, invoice_number, client_email, client_name, total, currency, date, is_paid, status')
        .eq('user_id', prof.user_id)
        .eq('is_paid', false)
        .lte('date', cutoff)
        .is('deleted_at', null);

      for (const inv of invoices || []) {
        if (!inv.client_email) { skipped++; continue; }
        const daysOverdue = Math.floor((now.getTime() - new Date(inv.date).getTime()) / 86400000);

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

        const message = `Bonjour ${inv.client_name || ''},<br/><br/>Votre facture <strong>${inv.invoice_number}</strong> d'un montant de <strong>${Number(inv.total).toLocaleString()} ${inv.currency}</strong> est impayée depuis <strong>${daysOverdue} jour(s)</strong>. Merci de procéder au règlement dans les meilleurs délais.`;

        try {
          const res = await admin.functions.invoke('send-invoice-email', {
            body: {
              invoiceId: inv.id,
              to: inv.client_email,
              subject: `Rappel : Facture ${inv.invoice_number} impayée`,
              message,
            },
          });
          if (res.error) throw new Error(res.error.message);
          await admin.from('payment_reminders_log').insert({
            user_id: prof.user_id,
            invoice_id: inv.id,
            days_overdue: daysOverdue,
            recipient_email: inv.client_email,
            status: 'sent',
          });
          sent++;
          results.push({ invoice: inv.invoice_number, to: inv.client_email, daysOverdue });
        } catch (e) {
          errors++;
          await admin.from('payment_reminders_log').insert({
            user_id: prof.user_id,
            invoice_id: inv.id,
            days_overdue: daysOverdue,
            recipient_email: inv.client_email,
            status: 'failed',
            error_message: (e as Error).message,
          });
        }
      }
    }

    return new Response(JSON.stringify({ ok: true, sent, skipped, errors, results }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
