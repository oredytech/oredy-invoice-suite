import type { Invoice, RecurrenceFrequency } from '@/types/invoice';
import { amountDue } from '@/lib/invoiceAdvance';

type Bill = Pick<Invoice, 'documentType' | 'paymentStatus' | 'total' | 'currency'> & { advanceAmount?: number | null };
type Value = (amount: number, currency: string) => number;

const round = (n: number) => Math.round(n * 100) / 100;

/** Only real invoices carry money: no quotes, proformas, receipts…, and never cancelled ones. */
export const isRealInvoice = (i: { documentType?: string; paymentStatus?: string }) =>
  i.documentType === 'facture' && i.paymentStatus !== 'cancelled';

/** A real invoice with something still to collect (unpaid or partially paid). */
export const needsPayment = (i: Bill) => isRealInvoice(i) && amountDue(i) > 0;

/** Money already received on a real invoice: the full total when paid, otherwise the advance. */
export const collectedAmount = (i: Bill) =>
  isRealInvoice(i) ? round(Math.max(0, (Number(i.total) || 0) - amountDue(i))) : 0;

/** Billed / collected / still due on real invoices, every currency converted before adding. */
export function invoiceMoneyTotals(invoices: Bill[], value: Value) {
  const bills = invoices.filter(isRealInvoice);
  return {
    count: bills.length,
    invoiced: round(bills.reduce((s, i) => s + value(Number(i.total) || 0, i.currency), 0)),
    collected: round(bills.reduce((s, i) => s + value(collectedAmount(i), i.currency), 0)),
    unpaid: round(bills.reduce((s, i) => s + value(amountDue(i), i.currency), 0)),
  };
}

const PER_MONTH: Record<RecurrenceFrequency, number> = { weekly: 52 / 12, monthly: 1, quarterly: 1 / 3, yearly: 1 / 12 };
const MONTHS_PER_PERIOD: Record<RecurrenceFrequency, number> = { weekly: 12 / 52, monthly: 1, quarterly: 3, yearly: 12 };

export type SubscriptionMoney = {
  isActive: boolean;
  amount: number;
  currency: string;
  frequency: RecurrenceFrequency;
  providerCost?: number | null;
  providerCostFrequency?: 'period' | 'monthly';
  isOwnService?: boolean;
};

/** Supplier purchase cost for one customer billing period, in the subscription currency. */
export function providerCostPerPeriod(sub: Pick<SubscriptionMoney, 'providerCost' | 'providerCostFrequency' | 'isOwnService' | 'frequency'>) {
  if (sub.isOwnService) return 0;
  const cost = Math.max(0, Number(sub.providerCost) || 0);
  return sub.providerCostFrequency === 'monthly'
    ? cost * (MONTHS_PER_PERIOD[sub.frequency] ?? 1)
    : cost;
}

/** Sales, supplier purchase cost and profit for the displayed number of billed periods. */
export function subscriptionPeriodFinancials(sub: SubscriptionMoney, periods = 1) {
  const count = Math.max(1, Number(periods) || 1);
  const revenue = (Number(sub.amount) || 0) * count;
  const providerCost = providerCostPerPeriod(sub) * count;
  return { revenue: round(revenue), providerCost: round(providerCost), profit: round(revenue - providerCost) };
}

/** Monthly equivalent of all active subscriptions, converted to one currency. */
export function monthlySubscriptionRevenue(
  subs: SubscriptionMoney[],
  value: Value,
) {
  return round(subs.filter(s => s.isActive)
    .reduce((s, sub) => s + value(Number(sub.amount) || 0, sub.currency) * (PER_MONTH[sub.frequency] ?? 1), 0));
}

/** Monthly recurring sales, supplier costs and profit; every row is converted before addition. */
export function monthlySubscriptionFinancials(subs: SubscriptionMoney[], value: Value) {
  const active = subs.filter(s => s.isActive);
  const revenue = monthlySubscriptionRevenue(active, value);
  const providerCost = round(active.reduce((sum, sub) => {
    const monthlyCost = sub.isOwnService
      ? 0
      : sub.providerCostFrequency === 'monthly'
        ? Math.max(0, Number(sub.providerCost) || 0)
        : providerCostPerPeriod(sub) * (PER_MONTH[sub.frequency] ?? 1);
    return sum + value(monthlyCost, sub.currency);
  }, 0));
  return { revenue, providerCost, profit: round(revenue - providerCost) };
}
