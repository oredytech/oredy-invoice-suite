import { describe, expect, it } from 'vitest';
import { configuredOperation } from '../../supabase/functions/_shared/pawapayConfiguration';

const config = (currencies: unknown[]) => ({ countries: [{ country: 'COD', providers: [{ provider: 'ORANGE_COD', currencies }] }] });

describe('pawaPay payout permissions before collection', () => {
  it('does not mistake enabled deposits and refunds for enabled payouts', () => {
    const actualShape = config([{ currency: 'CDF', operationTypes: { DEPOSIT: {}, REFUND: {} } }]);
    expect(configuredOperation(actualShape, 'COD', 'ORANGE_COD', 'PAYOUT', 'CDF')).toBe(false);
    expect(configuredOperation(actualShape, 'COD', 'ORANGE_COD', 'DEPOSIT', 'CDF')).toBe(true);
  });
  it('requires the payout currency, not another enabled currency', () => {
    const currencies = [{ currency: 'CDF', operationTypes: { PAYOUT: {} } }, { currency: 'USD', operationTypes: { DEPOSIT: {} } }];
    expect(configuredOperation(config(currencies), 'COD', 'ORANGE_COD', 'PAYOUT', 'USD')).toBe(false);
    expect(configuredOperation(config(currencies), 'COD', 'ORANGE_COD', 'PAYOUT', 'CDF')).toBe(true);
  });
  it.each([[{ PAYOUT: {} }], [{ operationType: 'PAYOUT' }], ['PAYOUT']])('supports array operation representation %j', (...entries) => {
    expect(configuredOperation(config([{ currency: 'CDF', operationTypes: entries }]), 'COD', 'ORANGE_COD', 'PAYOUT', 'CDF')).toBe(true);
  });
  it('keeps malformed configuration unknown rather than falsely enabled or disabled', () => {
    expect(configuredOperation({}, 'COD', 'ORANGE_COD', 'PAYOUT', 'CDF')).toBeNull();
    expect(configuredOperation(config([{ currency: 'CDF' }]), 'COD', 'ORANGE_COD', 'PAYOUT', 'CDF')).toBeNull();
  });
  it('does not permit an unconfigured destination', () => {
    expect(configuredOperation(config([]), 'RWA', 'MTN_MOMO_RWA', 'PAYOUT', 'RWF')).toBe(false);
  });
});