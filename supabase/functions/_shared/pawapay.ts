// Shared pawaPay helpers (single FACELECT account, production).
export const PAWAPAY_BASE = Deno.env.get('PAWAPAY_BASE_URL') || 'https://api.pawapay.io';
export const COMMISSION_RATE = 0.03; // 3 % paid by the client

export const COUNTRY_CURRENCY: Record<string, string> = {
  COD: 'CDF', BEN: 'XOF', BFA: 'XOF', CIV: 'XOF', SEN: 'XOF', CMR: 'XAF', COG: 'XAF', GAB: 'XAF',
  KEN: 'KES', TZA: 'TZS', UGA: 'UGX', RWA: 'RWF', ZMB: 'ZMW', MWI: 'MWK', MOZ: 'MZN',
  NGA: 'NGN', GHA: 'GHS', SLE: 'SLE', ETH: 'ETB', LSO: 'LSL',
};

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
