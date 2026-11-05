import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { pawapay, predictProvider, FACELECT_RATE, PAWAPAY_RATE } from '../_shared/pawapay.ts';

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

const facelectShare = (fee: number) => (Number(fee) || 0) * FACELECT_RATE / (FACELECT_RATE + PAWAPAY_RATE);

// Admin console backend: every action re-checks the admin role server-side.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const auth = req.headers.get('Authorization') || '';
    const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await userClient.auth.getUser(auth.replace('Bearer ', ''));
    if (!user) return json({ error: 'Non connecté' }, 401);
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: isAdmin } = await admin.rpc('has_role', { _user_id: user.id, _role: 'admin' });
    if (!isAdmin) return json({ error: 'Accès refusé' }, 403);

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || '');
    const log = (a: string, target: string | null, details: unknown) =>
      admin.from('admin_actions_log').insert({ admin_id: user.id, action: a, target_user_id: target, details });

    if (action === 'overview') {
      const users: any[] = [];
      for (let page = 1; page <= 20; page++) {
        const { data } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
        users.push(...(data?.users || []));
        if (!data || data.users.length < 1000) break;
      }
      const [{ data: profiles }, { data: transfers }, { data: payments }, { data: withdrawals }, { data: roles }, { data: logs }, { data: callbacks }] = await Promise.all([
        admin.from('profiles').select('user_id, company_name, company_phone, sector, is_suspended, suspended_reason, suspended_at, last_seen_at, payout_phone'),
        admin.from('money_transfers').select('*').order('created_at', { ascending: false }).limit(1000),
        admin.from('payment_requests').select('id, user_id, amount, currency, charged_amount, charged_currency, commission_amount, status, payout_status, payout_failure_reason, failure_reason, provider, client_phone, recipient_name, reference, created_at').order('created_at', { ascending: false }).limit(1000),
        admin.from('admin_withdrawals').select('*').order('created_at', { ascending: false }),
        admin.from('user_roles').select('user_id, role'),
        admin.from('admin_actions_log').select('*').order('created_at', { ascending: false }).limit(200),
        admin.from('pawapay_callback_log').select('*').order('created_at', { ascending: false }).limit(300),
      ]);
      const pmap = new Map((profiles || []).map((p: any) => [p.user_id, p]));
      const adminIds = new Set((roles || []).filter((r: any) => r.role === 'admin').map((r: any) => r.user_id));
      const list = users.map((u) => ({
        id: u.id, email: u.email, created_at: u.created_at, last_sign_in_at: u.last_sign_in_at,
        banned_until: u.banned_until, is_admin: adminIds.has(u.id), ...(pmap.get(u.id) || {}),
      }));

      // Commission earned by FACELECT (completed operations only), per currency, minus withdrawals.
      const earned: Record<string, number> = {};
      for (const t of transfers || []) if (t.status === 'completed') earned[t.currency] = (earned[t.currency] || 0) + facelectShare(t.fee_amount);
      for (const p of payments || []) if (p.status === 'completed' && p.commission_amount) {
        const c = p.charged_currency || p.currency; earned[c] = (earned[c] || 0) + facelectShare(p.commission_amount);
      }
      const withdrawn: Record<string, number> = {};
      for (const w of withdrawals || []) if (w.status !== 'failed') withdrawn[w.currency] = (withdrawn[w.currency] || 0) + Number(w.amount);
      const balances = Object.keys({ ...earned, ...withdrawn }).map((c) => ({
        currency: c, earned: earned[c] || 0, withdrawn: withdrawn[c] || 0, available: Math.max(0, (earned[c] || 0) - (withdrawn[c] || 0)),
      }));
      const wb = await pawapay('/v2/wallet-balances').catch(() => null);
      return json({ users: list, transfers, payments, withdrawals, balances, logs, callbacks, wallets: wb?.ok ? (wb.json?.balances || wb.json) : null });
    }

    if (action === 'suspend' || action === 'unsuspend') {
      const target = String(body.userId || '');
      if (!/^[0-9a-f-]{36}$/i.test(target)) return json({ error: 'Utilisateur invalide' }, 400);
      if (target === user.id) return json({ error: 'Vous ne pouvez pas vous suspendre vous-même' }, 400);
      const suspend = action === 'suspend';
      const reason = suspend ? String(body.reason || 'Abus').slice(0, 500) : null;
      const { error: be } = await admin.auth.admin.updateUserById(target, { ban_duration: suspend ? '876000h' : 'none' } as any);
      if (be) return json({ error: be.message }, 400);
      await admin.from('profiles').update({ is_suspended: suspend, suspended_reason: reason, suspended_at: suspend ? new Date().toISOString() : null }).eq('user_id', target);
      await log(action, target, { reason });
      return json({ ok: true });
    }

    if (action === 'withdraw') {
      const amount = Number(body.amount);
      const currency = String(body.currency || '').toUpperCase();
      const phone = String(body.phone || '');
      if (!(amount > 0) || !/^[A-Z]{3}$/.test(currency) || phone.replace(/\D/g, '').length < 8) return json({ error: 'Montant, devise et numéro valides requis' }, 400);
      let rec;
      try { rec = await predictProvider(phone); } catch (e) { return json({ error: (e as Error).message }); }
      const payoutId = crypto.randomUUID();
      const { data: w } = await admin.from('admin_withdrawals').insert({ admin_id: user.id, phone: rec.phoneNumber, amount, currency, pawapay_payout_id: payoutId }).select().single();
      const p = await pawapay('/v2/payouts', 'POST', {
        payoutId, amount: String(amount), currency,
        recipient: { type: 'MMO', accountDetails: { phoneNumber: rec.phoneNumber, provider: rec.provider } },
        customerMessage: 'FACELECT',
      });
      const okP = p.ok && p.json?.status !== 'REJECTED';
      const reason = okP ? null : (p.json?.failureReason?.failureMessage || `pawaPay HTTP ${p.status}`);
      await admin.from('admin_withdrawals').update({ status: okP ? 'submitted' : 'failed', failure_reason: reason, updated_at: new Date().toISOString() }).eq('id', w!.id);
      await log('withdraw', null, { amount, currency, phone: rec.phoneNumber, ok: okP, reason });
      return json(okP ? { ok: true } : { error: reason });
    }

    return json({ error: 'Action inconnue' }, 400);
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
