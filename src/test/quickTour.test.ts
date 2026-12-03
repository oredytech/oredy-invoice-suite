import { describe, expect, it } from 'vitest';
import { quickTourSteps, shouldOfferQuickTour, tourStorageKey } from '@/config/quickTour';
import { navigationGroups } from '@/config/navigation';
const items = navigationGroups.flatMap(group => group.items);

describe('quick guide', () => {
  it('offers the guide to a new account once, not again after dismissal', () => {
    expect(shouldOfferQuickTour('2026-12-03T07:42:00Z', false)).toBe(true);
    expect(shouldOfferQuickTour('2026-12-03T07:42:00Z', true)).toBe(false);
  });
  it('does not interrupt existing accounts automatically', () => {
    expect(shouldOfferQuickTour('2026-11-01T00:00:00Z', false)).toBe(false);
  });
  it('only points at the menus the user can access', () => {
    const allowed = items.filter(item => ['/mon-loyer', '/settings', '/guide'].includes(item.path));
    expect(quickTourSteps(allowed).map(step => step.path)).toEqual(['/mon-loyer', '/settings', '/guide']);
    expect(quickTourSteps(allowed).some(step => step.path === '/create')).toBe(false);
  });
  it('limits the guide to eight essential menus and keeps the complete guide', () => {
    expect(quickTourSteps(items)).toHaveLength(8);
    expect(quickTourSteps(items).at(-1)?.path).toBe('/guide');
  });
  it('keeps each account’s dismissal separate', () => {
    expect(tourStorageKey('one')).not.toBe(tourStorageKey('two'));
  });
});