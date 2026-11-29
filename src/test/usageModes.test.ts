import { describe, it, expect } from 'vitest';
import { isPathInModes } from '@/config/usageModes';

describe('feature selection', () => {
  it('shows every tool when no mode is chosen', () => expect(isPathInModes('/stock', null)).toBe(true));
  it('keeps all billing tools when none are picked', () => expect(isPathInModes('/stock', ['billing'])).toBe(true));
  it('hides billing tools not picked', () => {
    const m = ['billing', 'feat:invoices'] as never;
    expect(isPathInModes('/create', m)).toBe(true);
    expect(isPathInModes('/stock', m)).toBe(false);
  });
  it('hides a mode not chosen', () => expect(isPathInModes('/transfert', ['billing'])).toBe(false));
  it('shows reminder payments when only debts are selected', () => expect(isPathInModes('/paiements-rappels', ['billing', 'feat:debts'] as never)).toBe(true));
  it('shows reminder payments when only invoices are selected', () => expect(isPathInModes('/paiements-rappels', ['billing', 'feat:invoices'] as never)).toBe(true));
  it('shows reminder payments to landlords without subscriptions', () => expect(isPathInModes('/paiements-rappels', ['landlord'])).toBe(true));
  it('does not show reminder payments for stock only', () => expect(isPathInModes('/paiements-rappels', ['billing', 'feat:stock'] as never)).toBe(false));
});
