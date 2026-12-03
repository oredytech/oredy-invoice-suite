import type { NavigationItem } from './navigation';

const DESCRIPTIONS: Record<string, string> = {
  '/dashboard': 'Retrouvez vos revenus, vos impayés et les chiffres clés de votre activité.',
  '/create': 'Créez une facture, un devis ou un reçu : choisissez un client, ajoutez les articles puis enregistrez le document.',
  '/history': 'Retrouvez vos documents, consultez leur paiement, téléchargez-les ou partagez-les avec vos clients.',
  '/templates': 'Choisissez un modèle prêt à l’emploi ou personnalisez vos documents avec votre logo et votre signature.',
  '/clients': 'Enregistrez vos clients pour retrouver leurs coordonnées et suivre les montants qu’ils vous doivent.',
  '/stock': 'Ajoutez vos produits, suivez les quantités et enregistrez vos ventes avec un reçu.',
  '/debts': 'Suivez ce qu’on vous doit et ce que vous devez, ajoutez des montants et enregistrez les paiements.',
  '/subscriptions': 'Gérez les services récurrents, leurs échéances et les rappels de paiement.',
  '/rentals': 'Ajoutez vos logements et vos locataires, puis suivez les loyers, les garanties et les échéances.',
  '/mon-loyer': 'Enregistrez votre logement, le numéro du bailleur et votre garantie pour suivre vos échéances.',
  '/school': 'Organisez votre année scolaire, vos classes et vos élèves.',
  '/school/fees': 'Suivez les frais scolaires et les paiements de chaque élève.',
  '/fournisseur': 'Déposez vos produits auprès d’une boutique et suivez leur réception et leurs ventes.',
  '/settings': 'Renseignez votre entreprise et ses informations fiscales pour compléter vos documents.',
  '/mes-fonctionnalites': 'Choisissez les outils que vous souhaitez garder dans votre menu.',
  '/guide': 'Retrouvez les explications détaillées et les captures de chaque outil dans le guide complet.',
};

export function quickTourSteps(items: NavigationItem[]) {
  const essential = items.filter(item => DESCRIPTIONS[item.path] && !['/mes-fonctionnalites', '/guide'].includes(item.path));
  return [...essential.slice(0, 6), ...items.filter(item => ['/mes-fonctionnalites', '/guide'].includes(item.path))]
    .map(item => ({ ...item, description: DESCRIPTIONS[item.path] }));
}

export const tourStorageKey = (userId: string) => `facelect:quick-tour:v1:${userId}`;

/** Existing accounts can replay manually; newly created accounts are offered it once per device. */
export function shouldOfferQuickTour(createdAt: string | undefined, alreadySeen: boolean) {
  return !alreadySeen && !!createdAt && Date.parse(createdAt) >= Date.parse('2026-12-03T00:00:00Z');
}