import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { fees, pickCurrency, msg, pawapay, predictProvider, convertAmount, providerEnabled, DECIMAL_CURRENCIES } from '../_shared/pawapay.ts';
import { z } from 'npm:zod@3';

const RentalPayment = z.object({ tenantRentalId: z.string().uuid(), rentPeriod: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) });

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

// Money transfer: debit the sender's Mobile Money (amount + fees), then pay the recipient (see pawapay-callback).
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const url = Deno.env.get('SUPABASE_URL');
    const anon = Deno.env.get('SUPABASE_ANON_KEY');
    const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !anon || !service) return json({ ok: false, error: 'Configuration indisponible' }, 500);
    const auth = req.headers.get('Authorization') || '';
    const userClient = createClient(url, anon, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await userClient.auth.getUser(auth.replace('Bearer ', ''));
    if (!user) return json({ ok: false, error: 'Non connecté' }, 401);

    const body = await req.json().catch(() => ({}));
    let { senderPhone, recipientPhone, recipientName, currency: cur, preview } = body;
    if (preview !== undefined && typeof preview !== 'boolean') return json({ ok: false, error: 'Aperçu invalide' }, 400);
    const admin = createClient(url, service);
    let rentalLink: { tenantRentalId: string; rentPeriod: string } | null = null;
    let rentalCurrency: string | null = null;
    if (body.tenantRentalId !== undefined || body.rentPeriod !== undefined) {
      const parsed = RentalPayment.safeParse(body);
      if (!parsed.success) return json({ ok: false, error: 'Logement et mois valides requis' }, 400);
      rentalLink = parsed.data;
      const { data: rental, error } = await admin.from('tenant_rentals').select('*').eq('id', rentalLink.tenantRentalId).eq('user_id', user.id).maybeSingle();
      if (error || !rental) return json({ ok: false, error: 'Logement indisponible ou non autorisé' }, 403);
      const normalized = (phone: unknown) => typeof phone === 'string' ? phone.replace(/\D/g, '') : '';
      if (normalized(recipientPhone) !== normalized(rental.landlord_phone) || Number(body.amount) !== Number(rental.rent_amount) || cur !== rental.currency) return json({ ok: false, error: 'Le destinataire, le montant et la devise doivent correspondre au loyer enregistré' }, 400);
      if (rentalLink.rentPeriod < rental.start_date.slice(0, 7) || (rental.end_date && rentalLink.rentPeriod > rental.end_date.slice(0, 7))) return json({ ok: false, error: 'Mois hors du bail' }, 400);
      recipientPhone = rental.landlord_phone; recipientName = rental.landlord_name; rentalCurrency = rental.currency;
      const { data: existing, error: transferError } = await admin.from('money_transfers').select('id').eq('user_id', user.id).eq('tenant_rental_id', rental.id).eq('rent_period', rentalLink.rentPeriod).in('status', ['completed', 'submitted', 'sending']);
      const cash = Array.isArray(rental.payments) ? rental.payments : [];
      const cashPaid = cash.filter((p: any) => p.period === rentalLink?.rentPeriod && p.currency === rental.currency).reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0);
      if (transferError) return json({ ok: false, error: 'Historique des règlements indisponible' }, 500);
      if (existing?.length || cashPaid >= Number(rental.rent_amount)) return json({ ok: false, error: 'Ce mois est déjà réglé ou un paiement est en cours' }, 409);
    }
    const amount = Number(body.amount);
    if (typeof senderPhone !== 'string' || typeof recipientPhone !== 'string' || senderPhone.length < 8 || recipientPhone.length < 8 || !(amount > 0) || amount > 100000000) {
      return json({ ok: false, error: 'Numéros et montant valides requis' }, 400);
    }
    let sender, rec;
    try { sender = await predictProvider(senderPhone); rec = await predictProvider(recipientPhone); }
    catch (e) { return json({ ok: false, error: (e as Error).message }); }
    // The debited number must belong to the requester: it is accepted only after an SMS code check (verify-sender-phone).
    const { data: owned, error: ownedError } = await admin.from('verified_sender_phones').select('id').eq('user_id', user.id).eq('phone_number', sender.phoneNumber).maybeSingle();
    if (ownedError) return json({ ok: false, error: 'Vérification du numéro indisponible' }, 500);
    if (!owned) return json({ ok: false, code: 'SENDER_NOT_VERIFIED', senderPhone: sender.phoneNumber, error: 'Confirmez d\'abord que ce numéro vous appartient avec le code reçu par SMS.' }, 403);
    const currency = pickCurrency(sender.country, cur);
    if (cur && currency !== String(cur).toUpperCase()) return json({ ok: false, error: `Devise ${cur} non disponible pour ce pays` });
    const f = fees(amount, currency);
    // Recipient gets the same currency if their country supports it, else converted to their local currency.
    const payoutCurrency = pickCurrency(rec.country, currency);
    if (rentalCurrency && payoutCurrency !== rentalCurrency) return json({ ok: false, error: 'Le réseau du bailleur ne reçoit pas la devise de ce loyer. Aucun prélèvement lancé.' }, 400);
    const raw = await convertAmount(f.net, currency, payoutCurrency);
    const payoutAmount = DECIMAL_CURRENCIES.includes(payoutCurrency) ? Math.floor(raw * 100) / 100 : Math.floor(raw);
    if (!(await providerEnabled(rec.country, rec.provider, 'PAYOUT', payoutCurrency))) {
      return json({ ok: false, error: `Le compte FACELECT n'est pas autorisé par pawaPay à verser en ${payoutCurrency} vers ${rec.provider.replace(/_/g, ' ')}. Aucun prélèvement lancé.` });
    }
    if (!(await providerEnabled(sender.country, sender.provider, 'DEPOSIT', currency))) {
      return json({ ok: false, error: `Le prélèvement en ${currency} sur ce réseau n'est pas autorisé par pawaPay. Aucun prélèvement lancé.` });
    }
    const extra = { payoutAmount, payoutCurrency, recipientCountry: rec.country, recipientProvider: rec.provider };
    if (preview) return json({ ok: true, ...f, currency, ...extra });

    const depositId = crypto.randomUUID();
    const { data: tr, error } = await admin.from('money_transfers').insert({
      user_id: user.id, sender_phone: sender.phoneNumber, recipient_phone: rec.phoneNumber,
      recipient_name: typeof recipientName === 'string' ? recipientName.slice(0, 80) : null,
      amount: f.net, currency, fee_amount: f.fees, total_amount: f.total, status: 'submitted', pawapay_deposit_id: depositId,
      payout_amount: payoutAmount, payout_currency: payoutCurrency, recipient_country: rec.country,
      tenant_rental_id: rentalLink?.tenantRentalId || null, rent_period: rentalLink?.rentPeriod || null,
    }).select().single();
    if (error) return json({ ok: false, error: error.message }, 500);

    const r = await pawapay('/v2/deposits', 'POST', {
      depositId, amount: String(f.total), currency,
      payer: { type: 'MMO', accountDetails: { phoneNumber: sender.phoneNumber, provider: sender.provider } },
      customerMessage: msg('FACELECT Transfert'), clientReferenceId: tr.id,
    });
    if (!r.ok || r.json?.status === 'REJECTED') {
      const reason = r.json?.failureReason?.failureMessage || `pawaPay HTTP ${r.status}`;
      await admin.from('money_transfers').update({ status: 'failed', failure_reason: reason }).eq('id', tr.id);
      return json({ ok: false, error: reason });
    }
    return json({ ok: true, id: tr.id, ...f, currency, ...extra });
  } catch (e) {
    return json({ ok: false, error: (e as Error).message }, 500);
  }
});
