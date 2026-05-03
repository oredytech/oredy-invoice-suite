 import { useState, useEffect, useCallback } from 'react';
 import { ExtendedCurrency, ExchangeRates, CURRENCY_CONFIG } from '@/types/invoice';
 import { getMetadata, setMetadata } from '@/lib/offlineDatabase';
 
 const RATES_KEY = 'exchange-rates';
const MANUAL_KEY = 'exchange-rates-manual';
 const RATES_CACHE_DURATION = 1000 * 60 * 60 * 24; // 24 hours
 
 // Fallback rates (approximate values)
 const FALLBACK_RATES: ExchangeRates = {
   USD: 1,
   EUR: 0.92,
   GBP: 0.79,
   CDF: 2800,
   XAF: 605,
   XOF: 605,
 };
 
 export const useCurrencyConverter = () => {
   const [rates, setRates] = useState<ExchangeRates>(FALLBACK_RATES);
   const [loading, setLoading] = useState(true);
   const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [manualMode, setManualModeState] = useState<boolean>(false);
 
   const loadRates = useCallback(async () => {
     try {
      // 1) If manual mode is active, always use manual rates (offline-safe)
      const manual = await getMetadata(MANUAL_KEY);
      if (manual && manual.enabled && manual.rates) {
        setRates(manual.rates);
        setManualModeState(true);
        setLastUpdated(manual.timestamp ? new Date(manual.timestamp) : new Date());
        setLoading(false);
        return;
      }
      setManualModeState(false);

       const cached = await getMetadata(RATES_KEY);
       if (cached && cached.rates && cached.timestamp) {
         const age = Date.now() - cached.timestamp;
         if (age < RATES_CACHE_DURATION) {
           setRates(cached.rates);
           setLastUpdated(new Date(cached.timestamp));
           setLoading(false);
           return;
         }
       }
 
      // Try free public API (no key required)
      try {
        const res = await fetch('https://open.er-api.com/v6/latest/USD');
        if (res.ok) {
          const data = await res.json();
          if (data && data.rates) {
            const next: ExchangeRates = {
              USD: 1,
              EUR: data.rates.EUR ?? FALLBACK_RATES.EUR,
              GBP: data.rates.GBP ?? FALLBACK_RATES.GBP,
              CDF: data.rates.CDF ?? FALLBACK_RATES.CDF,
              XAF: data.rates.XAF ?? FALLBACK_RATES.XAF,
              XOF: data.rates.XOF ?? FALLBACK_RATES.XOF,
            };
            setRates(next);
            setLastUpdated(new Date());
            await setMetadata(RATES_KEY, { rates: next, timestamp: Date.now() });
            setLoading(false);
            return;
          }
        }
      } catch (e) {
        console.warn('Currency API unavailable, using fallback rates');
      }

      // Fallback rates
      setRates(FALLBACK_RATES);
      setLastUpdated(new Date());
      await setMetadata(RATES_KEY, {
        rates: FALLBACK_RATES,
        timestamp: Date.now(),
      });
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
    const payload = { rates: { ...next, USD: 1 }, enabled: true, timestamp: Date.now() };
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

   const convert = useCallback(
     (amount: number, from: ExtendedCurrency, to: ExtendedCurrency): number => {
       if (from === to) return amount;
       // Convert to USD first, then to target currency
       const inUSD = amount / rates[from];
       return inUSD * rates[to];
     },
     [rates]
   );
 
   const formatCurrency = useCallback(
     (amount: number, currency: ExtendedCurrency): string => {
       const config = CURRENCY_CONFIG[currency];
       return new Intl.NumberFormat(config.locale, {
         style: 'currency',
         currency: currency === 'XAF' || currency === 'XOF' ? 'XAF' : currency,
         minimumFractionDigits: currency === 'CDF' || currency === 'XAF' || currency === 'XOF' ? 0 : 2,
       }).format(amount);
     },
     []
   );
 
   const getConversionPreview = useCallback(
     (amount: number, from: ExtendedCurrency): Record<ExtendedCurrency, number> => {
       const currencies: ExtendedCurrency[] = ['USD', 'EUR', 'GBP', 'CDF', 'XAF', 'XOF'];
       return currencies.reduce((acc, curr) => {
         acc[curr] = convert(amount, from, curr);
         return acc;
       }, {} as Record<ExtendedCurrency, number>);
     },
     [convert]
   );
 
   return {
     rates,
     loading,
     lastUpdated,
     convert,
     formatCurrency,
     getConversionPreview,
     refreshRates: loadRates,
    manualMode,
    setManualRates,
    disableManualMode,
   };
 };