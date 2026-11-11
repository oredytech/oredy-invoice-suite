/** Rules for matching a scanned label to stock products and computing scan totals. */

export interface ScanResult {
  product_name: string;
  brand?: string | null;
  variant?: string | null;
  keywords?: string[];
}

export function normalizeText(s: string) {
  return (s || '')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const STOP = new Set(['de', 'du', 'la', 'le', 'les', 'des', 'et', 'en', 'au', 'aux', 'the', 'of', 'and', 'avec', 'pour']);
export function tokens(s: string) {
  return normalizeText(s).split(' ').filter(t => t.length >= 2 && !STOP.has(t));
}

/** 0..1 similarity between what the label says and a product's name/reference. */
export function matchScore(scan: ScanResult, product: { name: string; sku?: string | null }) {
  const pTokens = tokens(`${product.name} ${product.sku || ''}`);
  if (!pTokens.length) return 0;
  const qTokens = new Set(tokens([scan.product_name, scan.brand, scan.variant, ...(scan.keywords || [])].filter(Boolean).join(' ')));
  if (!qTokens.size) return 0;
  const sku = normalizeText(product.sku || '');
  if (sku && sku.length >= 3 && qTokens.has(sku.replace(/ /g, ''))) return 1;
  const nameTokens = tokens(product.name);
  const hits = nameTokens.filter(t => qTokens.has(t) || [...qTokens].some(q => q.length >= 4 && (q.startsWith(t) || t.startsWith(q)))).length;
  const coverage = nameTokens.length ? hits / nameTokens.length : 0;
  const fullName = normalizeText(scan.product_name);
  const bonus = fullName && normalizeText(product.name) === fullName ? 0.2 : 0;
  return Math.min(1, coverage + bonus);
}

export function rankProducts<T extends { name: string; sku?: string | null }>(scan: ScanResult, products: T[], limit = 5) {
  return products
    .map(product => ({ product, score: matchScore(scan, product) }))
    .filter(r => r.score >= 0.34)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export type ScanMode = 'sale' | 'purchase';

/** Totals shown after a scan. Sale lowers stock, purchase raises it. */
export function scanTotals(input: { mode: ScanMode; quantity: number; unitPrice: number; currentStock: number; costPrice?: number | null }) {
  const qty = Math.max(0, Math.floor(Number(input.quantity) || 0));
  const unit = Math.max(0, Number(input.unitPrice) || 0);
  const total = Math.round(qty * unit * 100) / 100;
  const newStock = input.mode === 'sale' ? input.currentStock - qty : input.currentStock + qty;
  const margin = input.mode === 'sale' && input.costPrice != null
    ? Math.round((unit - input.costPrice) * qty * 100) / 100
    : null;
  return { quantity: qty, total, newStock, margin, insufficient: input.mode === 'sale' && newStock < 0 };
}
