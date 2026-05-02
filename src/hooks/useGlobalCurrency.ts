import { useCallback } from 'react';
import { useOfflineProfile } from './useOfflineProfile';
import { useCurrencyConverter } from './useCurrencyConverter';
import { ExtendedCurrency, CURRENCY_CONFIG } from '@/types/invoice';

/**
 * Returns helpers tied to the user's PRIMARY currency (set in Settings).
 * - convertToPrimary(amount, from)
 * - formatPrimary(amount)
 * - formatWithLocal(amount, sourceCurrency) → "12 000 USD (Soit : 33 600 000 CDF)"
 */
export function useGlobalCurrency() {
  const { profile } = useOfflineProfile();
  const { convert, formatCurrency, rates, lastUpdated, loading } = useCurrencyConverter();

  const primaryCurrency = ((profile as any)?.primaryCurrency || 'USD') as ExtendedCurrency;

  const convertToPrimary = useCallback(
    (amount: number, from: ExtendedCurrency | string) => {
      return convert(amount, (from || 'USD') as ExtendedCurrency, primaryCurrency);
    },
    [convert, primaryCurrency]
  );

  const formatPrimary = useCallback(
    (amount: number) => formatCurrency(amount, primaryCurrency),
    [formatCurrency, primaryCurrency]
  );

  /**
   * Display amount in primary currency, with original mention when source differs.
   * "12 000 USD (Soit : 33 600 000 CDF)"
   */
  const formatWithLocal = useCallback(
    (amount: number, sourceCurrency: ExtendedCurrency | string) => {
      const src = (sourceCurrency || primaryCurrency) as ExtendedCurrency;
      const inPrimary = convert(amount, src, primaryCurrency);
      const primaryStr = formatCurrency(inPrimary, primaryCurrency);
      if (src === primaryCurrency) return primaryStr;
      const localStr = formatCurrency(amount, src);
      return `${primaryStr} (Soit : ${localStr})`;
    },
    [convert, formatCurrency, primaryCurrency]
  );

  return {
    primaryCurrency,
    primarySymbol: CURRENCY_CONFIG[primaryCurrency]?.symbol || '$',
    convertToPrimary,
    formatPrimary,
    formatWithLocal,
    rates,
    lastUpdated,
    loading,
  };
}