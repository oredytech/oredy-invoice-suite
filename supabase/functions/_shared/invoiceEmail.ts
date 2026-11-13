// Server-only invoice email: content is built here from database records, never from request HTML.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

const GATEWAY_URL = 'https://connector-gateway.lovable.dev/resend';
export const escapeHtml = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
const headerSafe = (v: unknown) => String(v ?? '').replace(/[<>"\r\n]/g, '').trim().slice(0, 80);
const isEmail = (v: unknown): v is string => typeof v === 'string' && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v) && v.length <= 254;

export type InvoiceEmailInput = {
  paymentId?: string | null;
  invoiceId?: string | null;
  /** Recipient chosen by trusted server code (e.g. the client's address-book email). */
  to?: string | null;
  subject?: string | null;
  /** Plain text; escaped and line breaks preserved. */
  message?: string | null;
};

export async function sendInvoiceEmail(admin: SupabaseClient, input: InvoiceEmailInput) {
  const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
  const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
  if (!LOVABLE_API_KEY || !RESEND_API_KEY) return { ok: false as const, error: 'email_not_configured' };

  let recipient = input.to || undefined;
  let companyName = 'FACELECT';
  let invoiceNumber: string | null = null;
  let amount: number | null = null;
  let currency = 'USD';
  let downloadUrl: string | null = null;
  let userId: string | null = null;
  let senderEmail: string | undefined;
  let invoiceId: string | null = input.invoiceId || null;

  if (input.paymentId) {
    const { data: pr } = await admin.from('payment_requests').select('invoice_id, amount, currency, user_id').eq('id', input.paymentId).maybeSingle();
    if (pr) { invoiceId = pr.invoice_id; amount = Number(pr.amount); currency = pr.currency || currency; userId = pr.user_id; }
  }
  if (invoiceId) {
    const { data: inv } = await admin.from('invoices').select('invoice_number, total, currency, user_id').eq('id', invoiceId).maybeSingle();
    if (inv) {
      if (userId && inv.user_id !== userId) return { ok: false as const, error: 'mismatch' };
      invoiceNumber = inv.invoice_number; amount = amount ?? Number(inv.total); currency = inv.currency || currency; userId = userId || inv.user_id;
    }
    const { data: link } = await admin.from('pdf_links').select('token, recipient_email')
      .eq('invoice_id', invoiceId).is('deleted_at', null).order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (link) {
      recipient = recipient || link.recipient_email || undefined;
      const site = (Deno.env.get('PUBLIC_SITE_URL') || 'https://facelect.com').replace(/\/$/, '');
      downloadUrl = `${site}/d/${encodeURIComponent(link.token)}`;
    }
  }
  if (userId) {
    const { data: prof } = await admin.from('profiles').select('company_name, company_email').eq('user_id', userId).maybeSingle();
    if (prof?.company_name) companyName = prof.company_name;
    if (isEmail(prof?.company_email)) senderEmail = prof!.company_email as string;
  }
  if (!isEmail(recipient)) return { ok: false as const, error: 'no_recipient' };

  const subject = headerSafe(input.subject) || (invoiceNumber ? headerSafe(`Facture ${invoiceNumber} - ${companyName}`) : headerSafe(`Document - ${companyName}`));
  const intro = input.message
    ? escapeHtml(input.message).replace(/\n/g, '<br/>')
    : invoiceNumber
      ? `Votre paiement a bien été reçu. Voici votre facture <strong>${escapeHtml(invoiceNumber)}</strong>${amount != null ? ` d'un montant de <strong>${escapeHtml(amount.toLocaleString())} ${escapeHtml(currency)}</strong>` : ''}.`
      : 'Voici votre document.';
  const company = escapeHtml(companyName);
  const dl = downloadUrl ? escapeHtml(downloadUrl) : null;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: auto; padding: 24px; color: #0f172a;">
      <h2 style="margin:0 0 12px 0; color:#0f172a;">${company}</h2>
      <p>Bonjour,</p>
      <p>${intro}</p>
      ${dl ? `<p style="margin: 24px 0;"><a href="${dl}" style="background: linear-gradient(135deg,#3b82f6,#10b981); color: white; padding: 12px 22px; border-radius: 12px; text-decoration: none; font-weight: 600;">Télécharger la facture</a></p>
      <p style="font-size: 12px; color: #64748b;">Lien valable 7 jours : <a href="${dl}">${dl}</a></p>` : ''}
      <hr style="border:none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
      <p style="font-size:12px; color:#64748b;">Merci pour votre confiance.<br/>${company}</p>
    </div>`;

  const res = await fetch(`${GATEWAY_URL}/emails`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${LOVABLE_API_KEY}`, 'X-Connection-Api-Key': RESEND_API_KEY },
    body: JSON.stringify({
      from: `${headerSafe(companyName) || 'FACELECT'} <no-reply@facelect.com>`,
      ...(senderEmail ? { reply_to: senderEmail } : {}),
      to: [recipient], subject, html,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { console.error('Resend error', res.status, data); return { ok: false as const, error: 'send_failed' }; }
  return { ok: true as const, id: (data as any)?.id as string | undefined };
}
