import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { pawapay } from '../_shared/pawapay.ts';

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

// Live Mobile Money network status (pawaPay availability) for signed-in users.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const auth = req.headers.get('Authorization') || '';
    const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await client.auth.getUser(auth.replace('Bearer ', ''));
    if (!user) return json({ ok: false, error: 'Non connecté' }, 401);
    const body = await req.json().catch(() => ({}));
    const country = typeof body.country === 'string' && /^[A-Z]{3}$/.test(body.country) ? body.country : '';
    const q = country ? `?country=${country}` : '';
    const [av, conf] = await Promise.all([pawapay(`/v2/availability${q}`), pawapay(`/v2/active-conf${q}`)]);
    if (!av.ok) return json({ ok: false, error: `pawaPay HTTP ${av.status}` });
    const enabled = new Map<string, Set<string>>();
    if (conf.ok) for (const c of conf.json?.countries || []) for (const p of c.providers || []) {
      const ops = new Set<string>();
      for (const cur of p.currencies || []) for (const k of Object.keys(cur.operationTypes || {})) ops.add(k);
      enabled.set(`${c.country}:${p.provider}`, ops);
    }
    const networks: any[] = [];
    for (const c of (Array.isArray(av.json) ? av.json : [])) for (const p of c.providers || []) {
      const ops: Record<string, string> = {};
      const t = p.operationTypes || {};
      if (Array.isArray(t)) for (const o of t) ops[o.operationType] = o.status; else Object.assign(ops, t);
      const en = enabled.get(`${c.country}:${p.provider}`);
      networks.push({ country: c.country, provider: p.provider, deposit: ops.DEPOSIT || null, payout: ops.PAYOUT || null,
        depositEnabled: conf.ok ? !!en?.has('DEPOSIT') : null, payoutEnabled: conf.ok ? !!en?.has('PAYOUT') : null });
    }
    return json({ ok: true, checkedAt: new Date().toISOString(), networks });
  } catch (e) {
    return json({ ok: false, error: (e as Error).message }, 500);
  }
});
