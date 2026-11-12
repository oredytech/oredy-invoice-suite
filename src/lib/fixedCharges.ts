export interface FixedCharge {
  id: string;
  userId: string;
  name: string;
  category: string | null;
  amount: number;
  currency: string;
  dueDay: number;
  startMonth: string; // YYYY-MM
  endMonth: string | null;
  isActive: boolean;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseLike {
  id?: string;
  amount: number;
  currency: string;
  expenseDate: string;
  recurringExpenseId?: string | null;
  period?: string | null;
}

export type Convert = (amount: number, from: string, to: string) => number;

export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export function addMonths(month: string, n: number) {
  const [y, m] = month.split('-').map(Number);
  return monthKey(new Date(y, m - 1 + n, 1));
}

export function monthsBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let m = from; m <= to && out.length < 600; m = addMonths(m, 1)) out.push(m);
  return out;
}

export function chargeAppliesToMonth(c: Pick<FixedCharge, 'startMonth' | 'endMonth' | 'isActive'>, month: string) {
  return c.isActive && c.startMonth <= month && (!c.endMonth || month <= c.endMonth);
}

export function paidExpenseFor(chargeId: string, month: string, expenses: ExpenseLike[]) {
  return expenses.find(e => e.recurringExpenseId === chargeId && e.period === month) || null;
}

/** Due date of a charge in a month, clamped to the month's last day (31 → 28/29/30). */
export function chargeDueDate(dueDay: number, month: string) {
  const [y, m] = month.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  return new Date(y, m - 1, Math.min(Math.max(dueDay, 1), last));
}

export function chargesForMonth(charges: FixedCharge[], expenses: ExpenseLike[], month: string) {
  return charges.filter(c => chargeAppliesToMonth(c, month)).map(c => ({ charge: c, paid: paidExpenseFor(c.id, month, expenses), dueDate: chargeDueDate(c.dueDay, month) }));
}

/**
 * Month result: fixed charges count once — the recorded payment when it exists,
 * otherwise the planned amount. Paid charges are excluded from variable expenses.
 */
export function monthlyResult(opts: {
  month: string;
  invoices: { total: number; currency: string; date: string }[];
  expenses: ExpenseLike[];
  charges: FixedCharge[];
  convert: Convert;
  target: string;
}) {
  const { month, invoices, expenses, charges, convert, target } = opts;
  const revenue = invoices.filter(i => (i.date || '').slice(0, 7) === month).reduce((s, i) => s + convert(i.total, i.currency, target), 0);
  const variable = expenses.filter(e => !e.recurringExpenseId && (e.expenseDate || '').slice(0, 7) === month).reduce((s, e) => s + convert(e.amount, e.currency, target), 0);
  const fixed = chargesForMonth(charges, expenses, month).reduce((s, r) => s + (r.paid ? convert(r.paid.amount, r.paid.currency, target) : convert(r.charge.amount, r.charge.currency, target)), 0);
  return { month, revenue, variable, fixed, profit: revenue - variable - fixed };
}

/** Planned fixed charges up to `untilMonth` that have no recorded payment yet. */
export function unpaidFixedTotal(charges: FixedCharge[], expenses: ExpenseLike[], untilMonth: string, convert: Convert, target: string) {
  let total = 0;
  for (const c of charges) {
    if (!c.isActive) continue;
    const end = c.endMonth && c.endMonth < untilMonth ? c.endMonth : untilMonth;
    for (const m of monthsBetween(c.startMonth, end)) if (!paidExpenseFor(c.id, m, expenses)) total += convert(c.amount, c.currency, target);
  }
  return total;
}

export function monthlyFixedTotal(charges: FixedCharge[], month: string, convert: Convert, target: string) {
  return charges.filter(c => chargeAppliesToMonth(c, month)).reduce((s, c) => s + convert(c.amount, c.currency, target), 0);
}

/** Prefills a monthly fixed charge from a home the user rents (tenant side). */
export function chargeFromTenantRental(r: {
  name: string; landlord_name: string; landlord_phone: string; rent_amount: number; currency: string;
  due_day: number; start_date: string; end_date: string | null;
}, today: Date = new Date()) {
  const start = (r.start_date || '').slice(0, 7);
  const end = r.end_date ? r.end_date.slice(0, 7) : '';
  return {
    name: `Loyer — ${r.name}`,
    category: 'Loyer',
    amount: Number(r.rent_amount) || 0,
    currency: r.currency,
    dueDay: Math.min(31, Math.max(1, Math.round(Number(r.due_day) || 1))),
    startMonth: MONTH_RE.test(start) ? start : monthKey(today),
    endMonth: MONTH_RE.test(end) ? end : '',
    notes: `Bailleur : ${r.landlord_name}${r.landlord_phone ? ` · ${r.landlord_phone}` : ''}`,
  };
}
