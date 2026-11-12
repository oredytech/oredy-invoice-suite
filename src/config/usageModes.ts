export type UsageMode = 'billing' | 'landlord' | 'tenant' | 'transfer' | 'school' | 'supplier';

export const USAGE_MODES: { key: UsageMode; icon: string; label: string; desc: string; home: string }[] = [
  { key: 'billing', icon: '🧾', label: 'Facturation & gestion', desc: 'Factures, clients, dettes, dépenses, stock, contrats', home: '/dashboard' },
  { key: 'landlord', icon: '🏠', label: 'Je mets en location', desc: 'Mes biens, annonces, loyers, rappels, Mobile Money', home: '/rentals' },
  { key: 'tenant', icon: '🔑', label: 'Je cherche / loue un logement', desc: 'Annonces, candidatures, payer mon loyer', home: '/mon-loyer' },
  { key: 'transfer', icon: '💸', label: 'Transfert d’argent', desc: 'Envoyer de l’argent vers 20 pays', home: '/transfert' },
  { key: 'school', icon: '🏫', label: 'Gestion scolaire', desc: 'Élèves, classes, frais, notes', home: '/school' },
  { key: 'supplier', icon: '📦', label: 'Je fournis des produits à une boutique', desc: 'Déposer mes produits, suivre mes ventes', home: '/fournisseur' },
];

const ALWAYS = ['/settings', '/team', '/trash', '/guide', '/mes-fonctionnalites', '/parrainage', '/admin'];

/** Which usage mode a navigation path belongs to. */
export function modeOfPath(path: string): UsageMode {
  if (path === '/rentals') return 'landlord';
  if (path === '/mon-loyer' || path.startsWith('/logements')) return 'tenant';
  if (path === '/transfert') return 'transfer';
  if (path.startsWith('/school')) return 'school';
  if (path.startsWith('/fournisseur')) return 'supplier';
  return 'billing';
}

/** null/empty modes = everything visible (legacy accounts). */
export function isPathInModes(path: string, modes: UsageMode[] | null | undefined) {
  if (!modes || !modes.length) return true;
  if (ALWAYS.includes(path)) return true;
  return modes.includes(modeOfPath(path));
}

export function homeForModes(modes: UsageMode[] | null | undefined) {
  if (!modes || !modes.length || modes.includes('billing')) return '/dashboard';
  return USAGE_MODES.find((m) => m.key === modes[0])?.home || '/dashboard';
}
