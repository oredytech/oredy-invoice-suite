export interface SectorConfig {
  key: string;
  label: string;
  icon: string;
  description: string;
  features: string[];
  navItems: string[];
  clientLabel: string;
  documentTypes: string[];
  specificLabels?: Record<string, string>;
}

export const SECTORS: SectorConfig[] = [
  {
    key: 'entreprise',
    label: 'Entreprise',
    icon: '🏢',
    description: 'Gestion commerciale, factures, stock et clients',
    features: ['clients', 'products', 'invoices', 'templates', 'contracts', 'debts', 'subscriptions', 'services', 'reports', 'stock', 'settings', 'team', 'expenses'],
    navItems: ['/', '/create', '/clients', '/subscriptions', '/paiements-rappels', '/stock', '/debts', '/contracts', '/contract-templates', '/expenses', '/reports', '/history', '/templates', '/settings', '/team', '/trash'],
    clientLabel: 'Clients',
    documentTypes: ['Facture', 'Devis', 'Bon de commande', 'Bon de livraison', 'Reçu'],
  },
  {
    key: 'ecole',
    label: 'École',
    icon: '🏫',
    description: 'Gestion scolaire, élèves, inscriptions et frais',
    features: ['invoices', 'templates', 'debts', 'reports', 'settings', 'team', 'school', 'expenses'],
    navItems: ['/', '/create', '/debts', '/expenses', '/reports', '/history', '/templates', '/settings', '/team', '/trash', '/school', '/school/students', '/school/classes', '/school/enrollment', '/school/subjects', '/school/teachers', '/school/grades', '/school/fees', '/school/announcements'],
    clientLabel: 'Élèves',
    documentTypes: ['Facture scolaire', 'Reçu de paiement', 'Bulletin de notes', 'Attestation d\'inscription', 'Fiche d\'inscription'],
    specificLabels: {
      invoiceLabel: 'Facture scolaire',
      createDocLabel: 'Créer un document scolaire',
      debtLabel: 'Frais impayés',
      subscriptionLabel: 'Frais récurrents',
      reportLabel: 'Rapports scolaires',
    },
  },
  {
    key: 'universite',
    label: 'Université',
    icon: '🎓',
    description: 'Gestion universitaire, étudiants et frais académiques',
    features: ['clients', 'invoices', 'templates', 'debts', 'subscriptions', 'services', 'reports', 'contracts', 'settings', 'team', 'expenses'],
    navItems: ['/', '/create', '/clients', '/subscriptions', '/paiements-rappels', '/debts', '/contracts', '/expenses', '/reports', '/history', '/templates', '/settings', '/team', '/trash'],
    clientLabel: 'Étudiants',
    documentTypes: ['Facture académique', 'Reçu', 'Attestation', 'Contrat'],
  },
  {
    key: 'eglise',
    label: 'Église',
    icon: '⛪',
    description: 'Gestion de paroisse, dîmes, offrandes et membres',
    features: ['clients', 'invoices', 'templates', 'debts', 'reports', 'contracts', 'settings', 'team', 'expenses'],
    navItems: ['/', '/create', '/clients', '/debts', '/contracts', '/expenses', '/reports', '/history', '/templates', '/settings', '/team', '/trash'],
    clientLabel: 'Membres / Fidèles',
    documentTypes: ['Reçu de dîme', 'Reçu d\'offrande', 'Attestation', 'Reçu'],
  },
  {
    key: 'ong',
    label: 'ONG',
    icon: '🌍',
    description: 'Gestion de projets, partenaires et rapports',
    features: ['clients', 'invoices', 'templates', 'debts', 'subscriptions', 'reports', 'contracts', 'settings', 'team', 'expenses'],
    navItems: ['/', '/create', '/clients', '/subscriptions', '/paiements-rappels', '/debts', '/contracts', '/expenses', '/reports', '/history', '/templates', '/settings', '/team', '/trash'],
    clientLabel: 'Partenaires / Bénéficiaires',
    documentTypes: ['Facture', 'Reçu', 'Rapport', 'Contrat'],
  },
  {
    key: 'hopital',
    label: 'Hôpital / Clinique',
    icon: '🏥',
    description: 'Gestion médicale, patients, factures et stock',
    features: ['clients', 'products', 'invoices', 'templates', 'debts', 'subscriptions', 'reports', 'stock', 'settings', 'team', 'expenses'],
    navItems: ['/', '/create', '/clients', '/subscriptions', '/paiements-rappels', '/stock', '/debts', '/expenses', '/reports', '/history', '/templates', '/settings', '/team', '/trash'],
    clientLabel: 'Patients',
    documentTypes: ['Facture médicale', 'Reçu', 'Ordonnance', 'Devis médical'],
  },
];

export function getSectorConfig(sectorKey: string | null): SectorConfig {
  return SECTORS.find(s => s.key === sectorKey) || SECTORS[0]; // default to entreprise
}

export function isFeatureEnabled(sectorKey: string | null, feature: string): boolean {
  const sector = getSectorConfig(sectorKey);
  return sector.features.includes(feature);
}

// Modules available to every sector regardless of configuration
const UNIVERSAL_NAV = ['/paiements-rappels', '/fournisseur', '/rentals', '/mon-loyer', '/logements', '/transfert', '/mes-fonctionnalites', '/suggestions', '/parrainage', '/settings', '/team', '/trash', '/guide'];

export function isNavItemVisible(sectorKey: string | null, path: string): boolean {
  if (UNIVERSAL_NAV.includes(path)) return true;
  const sector = getSectorConfig(sectorKey);
  return sector.navItems.includes(path);
}
