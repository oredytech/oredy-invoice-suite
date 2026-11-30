// Pure helpers for the rental (loyer) module.
import { guaranteeSchedule, guaranteeCoversDate } from '../../supabase/functions/_shared/rentalGuarantee';
export { guaranteeSchedule } from '../../supabase/functions/_shared/rentalGuarantee';

export interface LeaseLike {
  start_date: string;
  end_date?: string | null;
  due_day: number;
  rent_amount: number;
  currency: string;
  guarantee_months?: number | null;
  rent_paid_on?: string | null;
}

const pad = (n: number) => String(n).padStart(2, '0');

export function periodKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function periodLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
}

/** Every monthly period from the lease start up to the current month (or lease end). */
export function leasePeriods(lease: LeaseLike, today = new Date()): string[] {
  const start = new Date(lease.start_date + 'T00:00:00');
  const endLimit = lease.end_date ? new Date(lease.end_date + 'T00:00:00') : today;
  const last = endLimit < today ? endLimit : today;
  const out: string[] = [];
  const cur = new Date(start.getFullYear(), start.getMonth(), 1);
  while (cur <= last) {
    out.push(periodKey(cur));
    cur.setMonth(cur.getMonth() + 1);
  }
  return out;
}

/** Due date of a period, clamped to the month's last day. */
export function dueDateOf(key: string, dueDay: number): Date {
  const [y, m] = key.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  return new Date(y, m - 1, Math.min(Math.max(1, dueDay), lastDay));
}

/** Periods not yet paid whose due date has passed. */
export function overduePeriods(lease: LeaseLike, paidPeriods: string[], today = new Date()): string[] {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const paid = new Set(paidPeriods);
  const { dueDay } = guaranteeSchedule(lease);
  return leasePeriods(lease, today).filter((p) => {
    const due = dueDateOf(p, dueDay || lease.due_day);
    const iso = `${due.getFullYear()}-${pad(due.getMonth() + 1)}-${pad(due.getDate())}`;
    return !paid.has(p) && !guaranteeCoversDate(lease, iso) && due < t;
  });
}

/** Next due date from today for unpaid upcoming rent. */
export function nextDueDate(lease: LeaseLike, paidPeriods: string[], today = new Date()): Date {
  const paid = new Set(paidPeriods);
  const { dueDate, dueDay } = guaranteeSchedule(lease);
  if (dueDate && dueDate >= `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}` && !paid.has(dueDate.slice(0, 7))) return new Date(dueDate + 'T00:00:00');
  const cur = new Date(today.getFullYear(), today.getMonth(), 1);
  for (let i = 0; i < 24; i++) {
    const k = periodKey(cur);
    if (!paid.has(k)) return dueDateOf(k, dueDay || lease.due_day);
    cur.setMonth(cur.getMonth() + 1);
  }
  return dueDateOf(periodKey(cur), lease.due_day);
}

/** Renewal: extends the lease end by `months` (default 12) from the current end (or today). */
export function renewEndDate(endDate: string | null | undefined, months = 12, today = new Date()): string {
  const base = endDate ? new Date(endDate + 'T00:00:00') : today;
  const d = new Date(base.getFullYear(), base.getMonth() + months, base.getDate());
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function daysUntil(dateStr: string | null | undefined, today = new Date()): number | null {
  if (!dateStr) return null;
  const d = new Date(dateStr + 'T00:00:00');
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((d.getTime() - t.getTime()) / 86400000);
}

export function formatMoney(amount: number, currency: string): string {
  return `${Number(amount || 0).toLocaleString('fr-FR')} ${currency}`;
}

export function defaultLeaseTerms(p: {
  landlord: string; tenant: string; property: string; address?: string | null;
  rent: number; currency: string; dueDay: number; deposit: number; start: string; end?: string | null;
}): string {
  return `CONTRAT DE BAIL

Entre ${p.landlord || 'le Bailleur'}, ci-après « le Bailleur »,
et ${p.tenant}, ci-après « le Locataire ».

Article 1 – Objet : Le Bailleur donne en location au Locataire le bien « ${p.property} »${p.address ? ` situé ${p.address}` : ''}.

Article 2 – Durée : Le bail prend effet le ${p.start}${p.end ? ` et prend fin le ${p.end}` : ''}. Il est renouvelable par accord des parties.

Article 3 – Loyer : Le loyer mensuel est fixé à ${formatMoney(p.rent, p.currency)}, payable au plus tard le ${p.dueDay} de chaque mois, notamment par Mobile Money via le lien transmis par le Bailleur.

Article 4 – Garantie : Le Locataire verse une garantie de ${formatMoney(p.deposit, p.currency)}, restituée en fin de bail après l'état des lieux de sortie, déduction faite des éventuelles réparations.

Article 5 – Obligations : Le Locataire s'engage à user paisiblement des lieux, à les entretenir et à ne pas sous-louer sans accord écrit du Bailleur.

Article 6 – États des lieux : Un état des lieux est établi à l'entrée et à la sortie du Locataire.

Fait pour servir et valoir ce que de droit.`;
}

const esc = (s: string) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** Only accept a drawn signature image (base64 PNG/JPEG/WebP); anything else is dropped. */
export const safeSignatureSrc = (value?: string | null): string | null =>
  typeof value === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value) ? value : null;

/** Opens a printable window (user can save as PDF). */
export function printDocument(title: string, bodyHtml: string) {
  const w = window.open('', '_blank');
  if (!w) return;
  w.document.write(`<!doctype html><html><head><title>${esc(title)}</title><style>
    body{font-family:Georgia,serif;max-width:720px;margin:40px auto;padding:0 24px;color:#111;line-height:1.55}
    h1{font-size:22px;border-bottom:2px solid #111;padding-bottom:8px}
    table{width:100%;border-collapse:collapse;margin:16px 0}td{padding:6px 4px;border-bottom:1px solid #ddd}
    pre{white-space:pre-wrap;font-family:inherit}.sig{margin-top:40px;display:flex;justify-content:space-between}
    img.s{max-height:80px}</style></head><body>${bodyHtml}<script>setTimeout(()=>print(),300)</script></body></html>`);
  w.document.close();
}

export function receiptHtml(r: {
  number: string; landlord: string; tenant: string; property: string; period: string;
  amount: number; currency: string; paidAt: string; method: string;
}): string {
  return `<h1>QUITTANCE DE LOYER N° ${esc(r.number)}</h1>
  <p>Je soussigné(e) <b>${esc(r.landlord)}</b>, bailleur, déclare avoir reçu de <b>${esc(r.tenant)}</b>
  la somme de <b>${esc(formatMoney(r.amount, r.currency))}</b> au titre du loyer de <b>${esc(periodLabel(r.period))}</b>
  pour le bien « ${esc(r.property)} ».</p>
  <table><tr><td>Date de paiement</td><td>${esc(r.paidAt)}</td></tr><tr><td>Mode</td><td>${esc(r.method)}</td></tr></table>
  <p>Cette quittance annule tous les reçus qui auraient pu être donnés pour acompte sur la période.</p>
  <div class="sig"><span>Le Bailleur</span><span>${esc(new Date().toLocaleDateString('fr-FR'))}</span></div>`;
}

export function leaseHtml(terms: string, tenantSignature?: string | null): string {
  const sig = safeSignatureSrc(tenantSignature);
  return `<pre>${esc(terms)}</pre><div class="sig"><div>Le Bailleur</div><div>Le Locataire<br/>${
    sig ? `<img class="s" src="${esc(sig)}" alt="Signature du locataire"/>` : ''}</div></div>`;
}
