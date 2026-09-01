import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';

const GATEWAY_URL = 'https://connector-gateway.lovable.dev/resend';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
    if (!LOVABLE_API_KEY || !RESEND_API_KEY) {
      return new Response(JSON.stringify({ error: 'email_not_configured' }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const { paymentId, invoiceId, to: explicitTo, subject: explicitSubject, message } = body || {};

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    let recipient = explicitTo as string | undefined;
    let companyName = 'FACELECT';
    let invoiceNumber: string | null = null;
    let amount: number | null = null;
    let currency = 'USD';
    let downloadUrl: string | null = null;
    let userId: string | null = null;
    let resolvedInvoiceId: string | null = invoiceId || null;

    if (paymentId) {
      const { data: pr } = await admin.from('payment_requests').select('*').eq('id', paymentId).maybeSingle();
      if (pr) {
        resolvedInvoiceId = pr.invoice_id;
        amount = Number(pr.amount);
        currency = pr.currency || currency;
        userId = pr.user_id;
      }
    }

    if (resolvedInvoiceId) {
      const { data: inv } = await admin.from('invoices').select('*').eq('id', resolvedInvoiceId).maybeSingle();
      if (inv) {
        recipient = recipient || (inv as any).client_email;
        invoiceNumber = (inv as any).invoice_number;
        amount = amount ?? Number((inv as any).total);
        currency = (inv as any).currency || currency;
        userId = userId || (inv as any).user_id;
      }
      const { data: link } = await admin.from('pdf_links')
        .select('token, recipient_email')
        .eq('invoice_id', resolvedInvoiceId)
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (link) {
        recipient = recipient || link.recipient_email;
        const origin = req.headers.get('origin') || `https://${new URL(req.url).host}`;
        downloadUrl = `${origin}/d/${link.token}`;
      }
    }

    if (userId) {
      const { data: prof } = await admin.from('profiles').select('company_name, company_email').eq('user_id', userId).maybeSingle();
      if (prof?.company_name) companyName = prof.company_name;
      var senderEmail = prof?.company_email as string | undefined;
    }

    if (!recipient) {
      return new Response(JSON.stringify({ error: 'no_recipient' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const subject = explicitSubject || (invoiceNumber ? `Facture ${invoiceNumber} - ${companyName}` : `Document - ${companyName}`);
    const greeting = `Bonjour,`;
    const intro = message || (invoiceNumber
      ? `Votre paiement a bien été reçu. Voici votre facture <strong>${invoiceNumber}</strong>${amount != null ? ` d'un montant de <strong>${amount.toLocaleString()} ${currency}</strong>` : ''}.`
      : `Voici votre document.`);

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: auto; padding: 24px; color: #0f172a;">
        <h2 style="margin:0 0 12px 0; color:#0f172a;">${companyName}</h2>
        <p>${greeting}</p>
        <p>${intro}</p>
        ${downloadUrl ? `<p style="margin: 24px 0;">
          <a href="${downloadUrl}" style="background: linear-gradient(135deg,#3b82f6,#10b981); color: white; padding: 12px 22px; border-radius: 12px; text-decoration: none; font-weight: 600;">Télécharger la facture</a>
        </p>
        <p style="font-size: 12px; color: #64748b;">Lien valable 7 jours : <a href="${downloadUrl}">${downloadUrl}</a></p>` : ''}
        <hr style="border:none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
        <p style="font-size:12px; color:#64748b;">Merci pour votre confiance.<br/>${companyName}</p>
      </div>
    `;

    // L'expéditeur est toujours le domaine vérifié de l'entreprise (facelect.com).
    // L'email de contact de l'utilisateur sert uniquement d'adresse de réponse.
    const fromAddress = `${companyName} <no-reply@facelect.com>`;
    const replyTo = (typeof senderEmail !== 'undefined' && senderEmail && /@/.test(senderEmail))
      ? senderEmail
      : undefined;

    const res = await fetch(`${GATEWAY_URL}/emails`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'X-Connection-Api-Key': RESEND_API_KEY,
      },
      body: JSON.stringify({
        from: fromAddress,
        ...(replyTo ? { reply_to: replyTo } : {}),
        to: [recipient],
        subject,
        html,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error('Resend error', res.status, data);
      return new Response(JSON.stringify({ error: 'send_failed', detail: data }), {
        status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ ok: true, id: data?.id }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});