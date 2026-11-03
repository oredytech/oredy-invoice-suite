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
