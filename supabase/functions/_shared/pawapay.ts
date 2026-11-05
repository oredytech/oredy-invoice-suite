import { configuredOperation } from './pawapayConfiguration.ts';

// Shared pawaPay helpers (single FACELECT account, production).
export const PAWAPAY_BASE = Deno.env.get('PAWAPAY_BASE_URL') || 'https://api.pawapay.io';
// Fee rules shared (copied) with supabase/functions/_shared/pawapay.ts — keep in sync.
export const FACELECT_FEE_RATE = 0.03;
export const PAWAPAY_FEE_RATE = 0.03;
/** Currencies pawaPay accepts per country (first = default). */
export const COUNTRY_CURRENCIES: Record<string, string[]> = {
  COD: ['CDF', 'USD'], BEN: ['XOF'], BFA: ['XOF'], CIV: ['XOF'], SEN: ['XOF'], CMR: ['XAF'], COG: ['XAF'], GAB: ['XAF'],
  KEN: ['KES'], TZA: ['TZS'], UGA: ['UGX'], RWA: ['RWF'], ZMB: ['ZMW'], MWI: ['MWK'], MOZ: ['MZN'],
  NGA: ['NGN'], GHA: ['GHS'], SLE: ['SLE'], ETH: ['ETB'], LSO: ['LSL'],
};
export const DECIMAL_CURRENCIES = ['USD'];
const round = (n: number, cur: string) =>
  DECIMAL_CURRENCIES.includes(cur.toUpperCase()) ? Math.round(n * 100) / 100 : Math.round(n);

/** The seller/recipient receives `net` exactly; the payer pays net + FACELECT fee + pawaPay fee. */
export function computeFees(net: number, currency: string, facelectRate = FACELECT_FEE_RATE, pawapayRate = PAWAPAY_FEE_RATE) {
  const n = round(net, currency);
  const facelect = round(n * facelectRate, currency);
  const pawapay = round(n * pawapayRate, currency);
  return { net: n, facelect, pawapay, fees: round(facelect + pawapay, currency), total: round(n + facelect + pawapay, currency) };
}

/** Keep the requested currency if the payer's country supports it, else that country's default. */
export function pickCurrency(country: string, requested?: string | null) {
  const list = COUNTRY_CURRENCIES[country] || [];
  const r = (requested || '').toUpperCase();
  if (list.includes(r)) return r;
  return list[0] || r || 'CDF';
}

export const FACELECT_RATE = Number(Deno.env.get('FACELECT_FEE_RATE') ?? FACELECT_FEE_RATE);
export const PAWAPAY_RATE = Number(Deno.env.get('PAWAPAY_FEE_RATE') ?? PAWAPAY_FEE_RATE);
export const fees = (net: number, cur: string) => computeFees(net, cur, FACELECT_RATE, PAWAPAY_RATE);

export async function pawapay(path: string, method = 'GET', body?: unknown) {
  const resp = await fetch(`${PAWAPAY_BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${Deno.env.get('PAWAPAY_API_TOKEN')}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await resp.json().catch(() => ({}));
  return { ok: resp.ok, status: resp.status, json };
}

export function cleanPhone(p: string) {
  return (p || '').replace(/[^\d]/g, '');
}

export async function predictProvider(phone: string) {
  const r = await pawapay('/v2/predict-provider', 'POST', { phoneNumber: cleanPhone(phone) });
  if (!r.ok || !r.json?.provider) {
    throw new Error(r.json?.failureReason?.failureMessage || 'Numéro Mobile Money non reconnu');
  }
  return r.json as { country: string; provider: string; phoneNumber: string };
}

export async function convertAmount(amount: number, from: string, to: string): Promise<number> {
  if (!from || !to || from.toUpperCase() === to.toUpperCase()) return amount;
  try {
    const r = await fetch(`https://open.er-api.com/v6/latest/${from.toUpperCase()}`);
    const j = await r.json();
    const rate = j?.rates?.[to.toUpperCase()];
    if (typeof rate === 'number' && rate > 0) return amount * rate;
  } catch (_) { /* ignore */ }
  const fallback: Record<string, number> = { 'USD:CDF': 2800, 'CDF:USD': 1 / 2800 };
  const k = `${from.toUpperCase()}:${to.toUpperCase()}`;
  return fallback[k] ? amount * fallback[k] : amount;
}

export function msg(text: string) {
  // pawaPay: 4-22 chars, letters/digits/spaces
  const s = (text || 'FACELECT').replace(/[^a-zA-Z0-9 ]/g, '').slice(0, 22).trim();
  return s.length >= 4 ? s : 'FACELECT';
}

/** Verify operation and currency, never collect funds with unknown permissions. */
export async function providerEnabled(country: string, provider: string, op: 'PAYOUT' | 'DEPOSIT', currency?: string) {
  const r = await pawapay(`/v2/active-conf?country=${encodeURIComponent(country)}`);
  const enabled = r.ok ? configuredOperation(r.json, country, provider, op, currency) : null;
  if (enabled === null) throw new Error('Impossible de vérifier les autorisations pawaPay. Aucun prélèvement lancé ; réessayez plus tard.');
  return enabled;
}

/** Return the money to the sender when the payout can't be done. */
export async function refundDeposit(depositId: string, amount: number | string, currency: string) {
  const refundId = crypto.randomUUID();
  const r = await pawapay('/v2/refunds', 'POST', { refundId, depositId, amount: String(amount), currency });
  return { refundId, ok: r.ok && r.json?.status !== 'REJECTED', reason: r.json?.failureReason?.failureMessage };
}
