/** Pays couverts par pawaPay (Mobile Money). */
export type PawaCountry = { code: string; name: string; flag: string; dial: string; currencies: string[] };

export const PAWAPAY_COUNTRIES: PawaCountry[] = [
  { code: 'COD', name: 'RD Congo', flag: '🇨🇩', dial: '243', currencies: ['CDF', 'USD'] },
  { code: 'COG', name: 'Congo-Brazzaville', flag: '🇨🇬', dial: '242', currencies: ['XAF'] },
  { code: 'CMR', name: 'Cameroun', flag: '🇨🇲', dial: '237', currencies: ['XAF'] },
  { code: 'GAB', name: 'Gabon', flag: '🇬🇦', dial: '241', currencies: ['XAF'] },
  { code: 'RWA', name: 'Rwanda', flag: '🇷🇼', dial: '250', currencies: ['RWF'] },
  { code: 'UGA', name: 'Ouganda', flag: '🇺🇬', dial: '256', currencies: ['UGX'] },
  { code: 'KEN', name: 'Kenya', flag: '🇰🇪', dial: '254', currencies: ['KES'] },
  { code: 'TZA', name: 'Tanzanie', flag: '🇹🇿', dial: '255', currencies: ['TZS'] },
  { code: 'ZMB', name: 'Zambie', flag: '🇿🇲', dial: '260', currencies: ['ZMW'] },
  { code: 'MWI', name: 'Malawi', flag: '🇲🇼', dial: '265', currencies: ['MWK'] },
  { code: 'MOZ', name: 'Mozambique', flag: '🇲🇿', dial: '258', currencies: ['MZN'] },
  { code: 'ETH', name: 'Éthiopie', flag: '🇪🇹', dial: '251', currencies: ['ETB'] },
  { code: 'LSO', name: 'Lesotho', flag: '🇱🇸', dial: '266', currencies: ['LSL'] },
  { code: 'NGA', name: 'Nigeria', flag: '🇳🇬', dial: '234', currencies: ['NGN'] },
  { code: 'GHA', name: 'Ghana', flag: '🇬🇭', dial: '233', currencies: ['GHS'] },
  { code: 'SLE', name: 'Sierra Leone', flag: '🇸🇱', dial: '232', currencies: ['SLE'] },
  { code: 'CIV', name: "Côte d'Ivoire", flag: '🇨🇮', dial: '225', currencies: ['XOF'] },
  { code: 'SEN', name: 'Sénégal', flag: '🇸🇳', dial: '221', currencies: ['XOF'] },
  { code: 'BEN', name: 'Bénin', flag: '🇧🇯', dial: '229', currencies: ['XOF'] },
  { code: 'BFA', name: 'Burkina Faso', flag: '🇧🇫', dial: '226', currencies: ['XOF'] },
];

export const countryByCode = (c: string) => PAWAPAY_COUNTRIES.find((x) => x.code === c);
export const countryOfPhone = (phone: string) => {
  const d = (phone || '').replace(/\D/g, '');
  return PAWAPAY_COUNTRIES.find((x) => d.startsWith(x.dial));
};
/** Combine indicatif + numéro local (retire le 0 initial ou un indicatif déjà saisi). */
export const fullPhone = (dial: string, local: string) => {
  let d = (local || '').replace(/\D/g, '');
  if (d.startsWith(dial) && d.length > dial.length + 6) return d;
  d = d.replace(/^0+/, '');
  return dial + d;
};
