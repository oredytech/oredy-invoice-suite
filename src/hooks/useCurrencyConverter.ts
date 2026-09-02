import { useState, useEffect, useCallback } from 'react';
import {
  ExtendedCurrency,
  ExchangeRates,
  CURRENCY_CONFIG,
  ALL_CURRENCIES,
  isZeroDecimalCurrency,
} from '@/types/invoice';
import { getMetadata, setMetadata } from '@/lib/offlineDatabase';

const RATES_KEY = 'exchange-rates';
const MANUAL_KEY = 'exchange-rates-manual';
const RATES_CACHE_DURATION = 1000 * 60 * 60 * 24;

// Approximate offline values, expressed as units of each currency for 1 USD.
const BASE_FALLBACK: Partial<Record<ExtendedCurrency, number>> = {
  USD: 1, EUR: 0.92, GBP: 0.79, DZD: 134, AOA: 910, XOF: 605, XAF: 605,
  BWP: 13.6, BIF: 2950, CVE: 101, KMF: 452, CDF: 2800, DJF: 178,
  EGP: 48, ERN: 15, ETB: 122, GMD: 71, GHS: 15.5, GNF: 8600, KES: 129,
  LSL: 18, LRD: 195, LYD: 4.85, MGA: 4550, MWK: 1740, MRU: 39.8,
  MUR: 46, MAD: 9.9, MZN: 64, NAD: 18, NGN: 1550, RWF: 1370,
  STN: 22.6, SCR: 14.3, SLE: 22.7, SOS: 571, ZAR: 18, SSP: 1300,
  SDG: 601, SZL: 18, TZS: 2700, TND: 3.1, UGX: 3700, ZMW: 26.5, ZWL: 26,
};

const FALLBACK_RATES: ExchangeRates = ALL_CURRENCIES.reduce((acc, currency) => {
  acc[currency] = BASE_FALLBACK[currency] ?? 1;
  return acc;
}, {} as ExchangeRates);

const completeRates = (rates: Partial<Record<ExtendedCurrency, number>>): ExchangeRates =>
  ALL_CURRENCIES.reduce((acc, currency) => {
    acc[currency] = rates[currency] ?? FALLBACK_RATES[currency];
    return acc;
  }, {} as ExchangeRates);

export const useCurrencyConverter = () => {
  const [rates, setRates] = useState<ExchangeRates>(FALLBACK_RATES);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [manualMode, setManualModeState] = useState(false);

  const loadRates = useCallback(async () => {
    try {
      const manual = await getMetadata(MANUAL_KEY);
      if (manual?.enabled && manual.rates) {
        setRates(completeRates(manual.rates));
        setManualModeState(true);
        setLastUpdated(manual.timestamp ? new Date(manual.timestamp) : new Date());
        return;
      }
      setManualModeState(false);

      const cached = await getMetadata(RATES_KEY);
      if (cached?.rates && cached.timestamp && Date.now() - cached.timestamp < RATES_CACHE_DURATION) {
        setRates(completeRates(cached.rates));
        setLastUpdated(new Date(cached.timestamp));
        return;
      }

      try {
        const response = await fetch('https://open.er-api.com/v6/latest/USD');
        if (response.ok) {
          const data = await response.json();
          if (data?.rates) {
            const next = completeRates(data.rates);
            setRates(next);
            setLastUpdated(new Date());
            await setMetadata(RATES_KEY, { rates: next, timestamp: Date.now() });
            return;
          }
        }
      } catch {
        console.warn('Currency API unavailable, using offline rates');
      }

      setRates(FALLBACK_RATES);
      setLastUpdated(new Date());
      await setMetadata(RATES_KEY, { rates: FALLBACK_RATES, timestamp: Date.now() });
    } catch (error) {
      console.error('Error loading rates:', error);
      setRates(FALLBACK_RATES);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRates();
  }, [loadRates]);

  const setManualRates = useCallback(async (next: ExchangeRates) => {
    const payload = { rates: completeRates({ ...next, USD: 1 }), enabled: true, timestamp: Date.now() };
    await setMetadata(MANUAL_KEY, payload);
    setRates(payload.rates);
    setManualModeState(true);
    setLastUpdated(new Date(payload.timestamp));
  }, []);

  const disableManualMode = useCallback(async () => {
    const existing = (await getMetadata(MANUAL_KEY)) || {};
    await setMetadata(MANUAL_KEY, { ...existing, enabled: false });
    setManualModeState(false);
    await loadRates();
  }, [loadRates]);

  const convert = useCallback((amount: number, from: ExtendedCurrency, to: ExtendedCurrency): number => {
    if (from === to) return amount;
    const fromRate = rates[from] || FALLBACK_RATES[from] || 1;
    const toRate = rates[to] || FALLBACK_RATES[to] || 1;
    return (amount / fromRate) * toRate;
  }, [rates]);

  const formatCurrency = useCallback((amount: number, currency: ExtendedCurrency): string => {
    const config = CURRENCY_CONFIG[currency] || CURRENCY_CONFIG.USD;
    const digits = isZeroDecimalCurrency(currency) ? 0 : 2;
    try {
      return new Intl.NumberFormat(config.locale, {
        style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits,
      }).format(amount);
    } catch {
      return `${config.symbol} ${amount.toLocaleString(config.locale, { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
    }
  }, []);

  const getConversionPreview = useCallback((amount: number, from: ExtendedCurrency): Record<ExtendedCurrency, number> =>
    ALL_CURRENCIES.reduce((acc, currency) => {
      acc[currency] = convert(amount, from, currency);
      return acc;
    }, {} as Record<ExtendedCurrency, number>), [convert]);

  return {
    rates, loading, lastUpdated, convert, formatCurrency,
    getConversionPreview, refreshRates: loadRates, manualMode, setManualRates, disableManualMode,
  };
};
