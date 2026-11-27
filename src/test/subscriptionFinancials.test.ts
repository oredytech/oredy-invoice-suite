import { describe, expect, it } from 'vitest';
import { monthlySubscriptionFinancials, providerCostPerPeriod, subscriptionPeriodFinancials } from '@/lib/moneyTotals';

const toUsd = (amount: number, currency: string) => currency === 'CDF' ? amount / 2800 : amount;

describe('subscription supplier costs', () => {
  it('subtracts a supplier cost entered for the billed period', () => {
    const result = subscriptionPeriodFinancials({
      isActive: true, amount: 120, currency: 'USD', frequency: 'yearly',
      providerCost: 70, providerCostFrequency: 'period', isOwnService: false,
    });
    expect(result).toEqual({ revenue: 120, providerCost: 70, profit: 50 });
  });

  it('converts a monthly supplier cost to the customer billing period', () => {
    const subscription = {
      isActive: true, amount: 120, currency: 'USD', frequency: 'yearly' as const,
      providerCost: 5, providerCostFrequency: 'monthly' as const, isOwnService: false,
    };
    expect(providerCostPerPeriod(subscription)).toBe(60);
    expect(subscriptionPeriodFinancials(subscription).profit).toBe(60);
  });

  it('does not deduct an external supplier cost when the user provides the service', () => {
    const result = subscriptionPeriodFinancials({
      isActive: true, amount: 120, currency: 'USD', frequency: 'yearly',
      providerCost: 70, providerCostFrequency: 'period', isOwnService: true,
    });
    expect(result.providerCost).toBe(0);
    expect(result.profit).toBe(120);
  });

  it('converts every currency before adding monthly supplier costs and profits', () => {
    const result = monthlySubscriptionFinancials([
      { isActive: true, amount: 120, currency: 'USD', frequency: 'yearly', providerCost: 70, providerCostFrequency: 'period' },
      { isActive: true, amount: 28000, currency: 'CDF', frequency: 'monthly', providerCost: 14000, providerCostFrequency: 'monthly' },
    ], toUsd);
    expect(result.revenue).toBe(20);
    expect(result.providerCost).toBe(10.83);
    expect(result.profit).toBe(9.17);
  });
});
