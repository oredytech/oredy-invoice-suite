export type UsageMode = 'billing' | 'landlord' | 'tenant' | 'transfer' | 'school' | 'supplier';

export const USAGE_MODES: { key: UsageMode; icon: string; label: string; desc: string; home: string }[] = [
  { key: 'billing', icon: '🧾', label: 'Facturation & gestion', desc: 'Factures, clients, dettes, dépenses, stock, contrats', home: '/dashboard' },
  { key: 'landlord', icon: '🏠', label: 'Je mets en location', desc: 'Mes biens, annonces, loyers, rappels, Mobile Money', home: '/rentals' },
  { key: 'tenant', icon: '🔑', label: 'Je cherche / loue un logement', desc: 'Annonces, candidatures, payer mon loyer', home: '/mon-loyer' },
  { key: 'transfer', icon: '💸', label: 'Transfert d’argent', desc: 'Envoyer de l’argent vers 20 pays', home: '/transfert' },
  { key: 'school', icon: '🏫', label: 'Gestion scolaire', desc: 'Élèves, classes, frais, notes', home: '/school' },
  { key: 'supplier', icon: '📦', label: 'Je fournis des produits à une boutique', desc: 'Déposer mes produits, suivre mes ventes', home: '/fournisseur' },
];

/** Optional fine-grained tools inside a mode, stored as `feat:<key>` next to the mode key.
 * A mode with no `feat:` entries of its own keeps all its tools (legacy accounts). */
export const MODE_FEATURES: Partial<Record<UsageMode, { key: string; label: string; paths: string[] }[]>> = {
  billing: [
    { key: 'invoices', label: 'Factures & documents', paths: ['/create', '/history', '/templates'] },
    { key: 'clients', label: 'Clients', paths: ['/clients'] },
    { key: 'subscriptions', label: 'Abonnements', paths: ['/subscriptions'] },
    { key: 'stock', label: 'Stock, ventes & boutique', paths: ['/stock'] },
    { key: 'debts', label: 'Dettes & créances', paths: ['/debts'] },
    { key: 'expenses', label: 'Dépenses & bénéfices', paths: ['/expenses'] },
    { key: 'contracts', label: 'Contrats', paths: ['/contracts', '/contract-templates'] },
    { key: 'reports', label: 'Rapports', paths: ['/reports'] },
  ],
  landlord: [
    { key: 'rentals', label: 'Mes biens & loyers', paths: ['/rentals'] },
    { key: 'listings', label: 'Voir les annonces publiques', paths: ['/logements'] },
  ],
};

export const featureKey = (k: string) => `feat:${k}`;

/** Tools of a mode the user kept; all tools when none chosen. */
export function selectedFeatures(mode: UsageMode, modes: string[]) {
  const all = MODE_FEATURES[mode] || [];
  const picked = all.filter((f) => modes.includes(featureKey(f.key)));
  return picked.length ? picked : all;
}

const ALWAYS = ['/settings', '/team', '/trash', '/guide', '/mes-fonctionnalites', '/suggestions', '/parrainage', '/admin'];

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
  const mode = modeOfPath(path);
  const list = modes as string[];
  if (path === '/paiements-rappels') {
    return list.includes('landlord') || (list.includes('billing') && selectedFeatures('billing', list).some(f => ['invoices', 'debts', 'subscriptions'].includes(f.key)));
  }
  const owner = (Object.keys(MODE_FEATURES) as UsageMode[]).find((m) => MODE_FEATURES[m]!.some((f) => f.paths.includes(path)));
  if (owner && list.includes(owner)) return selectedFeatures(owner, list).some((f) => f.paths.includes(path));
  if (path === '/logements' && list.includes('tenant')) return true;
  return list.includes(mode);
}

export function homeForModes(modes: UsageMode[] | null | undefined) {
  if (!modes || !modes.length || modes.includes('billing')) return '/dashboard';
  return USAGE_MODES.find((m) => modes.includes(m.key))?.home || '/dashboard';
}
