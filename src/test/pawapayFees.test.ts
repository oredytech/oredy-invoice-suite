import { describe, it, expect } from 'vitest';
import { computeFees, pickCurrency } from '@/lib/pawapayFees';

describe('pawaPay fees & currency', () => {
  it('100 USD stays USD in DRC (no conversion to CDF)', () => expect(pickCurrency('COD', 'USD')).toBe('USD'));
  it('CDF stays CDF in DRC', () => expect(pickCurrency('COD', 'CDF')).toBe('CDF'));
  it('seller receives the full amount; client pays FACELECT + pawaPay fees on top', () => {
    const f = computeFees(100, 'USD');
    expect(f.net).toBe(100);
    expect(f.total).toBe(106);
  });
  it('CDF amounts are whole numbers', () => expect(computeFees(10000, 'CDF').total).toBe(10600));
});
