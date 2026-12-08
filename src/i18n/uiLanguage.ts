import { EN_GENERATED } from './enDictionary';
import { SW_GENERATED } from './swDictionary';
import { useSyncExternalStore } from 'react';

export type UiLanguage = 'fr' | 'en' | 'sw';
const norm = (l: string | null): UiLanguage => (l === 'en' || l === 'sw' ? l : 'fr');
const KEY = 'facelect-ui-language';
const listeners = new Set<() => void>();

export function getUiLanguage(): UiLanguage {
  try { return norm(localStorage.getItem(KEY)); } catch { return 'fr'; }
}
export function setUiLanguage(lang: string) {
  const next = norm(lang);
  try { localStorage.setItem(KEY, next); } catch { /* Storage may be unavailable. */ }
  document.documentElement.lang = next;
  listeners.forEach(l => l());
}
export const subscribeUiLanguage = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };

/** English labels keyed by the French source text, so untranslated text safely falls back to French. */
export const EN: Record<string, string> = {
  'Hors ligne · données locales': 'Offline · device data', 'Téléchargement': 'Downloading', 'Connexion faible · reprise automatique': 'Weak connection · automatic retry', 'Préparation': 'Preparing', 'Synchronisé': 'Synced', 'en attente': 'pending',
  'Sous-total': 'Subtotal', 'N° TVA': 'VAT No.', 'Vente à crédit (enregistrer comme dette)': 'Credit sale (record as a debt)',
  'Vue d’ensemble': 'Overview', 'Tableau de bord': 'Dashboard', 'Rapports': 'Reports',
  'Documents': 'Documents', 'Créer un document': 'Create a document', 'Tous les documents': 'All documents', 'Modèles de documents': 'Document templates',
  'Clients & services': 'Clients & services', 'Clients': 'Clients', 'Abonnements': 'Subscriptions', 'Stock & produits': 'Stock & products', 'Espace fournisseur': 'Supplier space',
  'Paiements & finances': 'Payments & finance', 'Paiements des rappels': 'Reminder payments', 'Dettes & créances': 'Debts & receivables', 'Dépenses & bénéfices': 'Expenses & profit', 'Transfert d’argent': 'Money transfer',
  'Immobilier': 'Real estate', 'Loyers · Bailleur': 'Rent · Landlord', 'Loyers · Locataire': 'Rent · Tenant', 'Logements à louer': 'Homes for rent',
  'Contrats': 'Contracts', 'Tous les contrats': 'All contracts', 'Modèles de contrats': 'Contract templates',
  'Gestion scolaire': 'School management', 'Année scolaire': 'School year', 'Élèves': 'Students', 'Classes': 'Classes', 'Inscriptions': 'Enrollments', 'Matières': 'Subjects', 'Enseignants': 'Teachers', 'Notes & bulletins': 'Grades & report cards', 'Frais scolaires': 'School fees', 'Annonces': 'Announcements',
  'Administration': 'Administration', 'Équipe': 'Team', 'Mes fonctionnalités': 'My features', 'Parrainage': 'Referral', 'Paramètres': 'Settings', 'Corbeille': 'Trash', 'Guide d’utilisation': 'User guide', 'Suggestions & problèmes': 'Suggestions & issues',
  'Super administrateur': 'Super administrator', 'Console admin': 'Admin console',
  'Guide rapide': 'Quick tour', 'Déconnexion': 'Sign out', 'Facture Électronique': 'Electronic Invoicing', 'Outils': 'Tools',
  'Compte suspendu': 'Account suspended', 'Langue': 'Language',
  'Retour': 'Back', 'Suivant': 'Next', 'Terminer': 'Finish', 'Voir le guide complet': 'See the full guide', 'Fermer': 'Close',
  'Retrouvez vos revenus, vos impayés et les chiffres clés de votre activité.': "See your revenue, unpaid amounts and your business's key figures.",
  'Créez une facture, un devis ou un reçu : choisissez un client, ajoutez les articles puis enregistrez le document.': 'Create an invoice, quote or receipt: choose a client, add the items, then save the document.',
  'Retrouvez vos documents, consultez leur paiement, téléchargez-les ou partagez-les avec vos clients.': 'Find your documents, check their payment, download them or share them with your clients.',
  'Choisissez un modèle prêt à l’emploi ou personnalisez vos documents avec votre logo et votre signature.': 'Pick a ready-made template or customize your documents with your logo and signature.',
  'Enregistrez vos clients pour retrouver leurs coordonnées et suivre les montants qu’ils vous doivent.': 'Save your clients to keep their details and track what they owe you.',
  'Ajoutez vos produits, suivez les quantités et enregistrez vos ventes avec un reçu.': 'Add your products, track quantities and record your sales with a receipt.',
  'Suivez ce qu’on vous doit et ce que vous devez, ajoutez des montants et enregistrez les paiements.': 'Track what you are owed and what you owe, add amounts and record payments.',
  'Gérez les services récurrents, leurs échéances et les rappels de paiement.': 'Manage recurring services, their due dates and payment reminders.',
  'Ajoutez vos logements et vos locataires, puis suivez les loyers, les garanties et les échéances.': 'Add your properties and tenants, then track rent, deposits and due dates.',
  'Enregistrez votre logement, le numéro du bailleur et votre garantie pour suivre vos échéances.': "Save your home, your landlord's number and your deposit to track due dates.",
  'Organisez votre année scolaire, vos classes et vos élèves.': 'Organize your school year, classes and students.',
  'Suivez les frais scolaires et les paiements de chaque élève.': "Track school fees and each student's payments.",
  'Déposez vos produits auprès d’une boutique et suivez leur réception et leurs ventes.': 'Consign your products to a shop and track their receipt and sales.',
  'Renseignez votre entreprise et ses informations fiscales pour compléter vos documents.': 'Enter your company and tax details to complete your documents.',
  'Choisissez les outils que vous souhaitez garder dans votre menu.': 'Choose the tools you want to keep in your menu.',
  'Retrouvez les explications détaillées et les captures de chaque outil dans le guide complet.': 'Find detailed explanations and screenshots of every tool in the full guide.',
};
const SW_SYNC: Record<string, string> = {
  'Hors ligne · données locales': 'Bila mtandao · data kwenye kifaa', 'Téléchargement': 'Inapakua',
  'Connexion faible · reprise automatique': 'Mtandao dhaifu · itajaribu tena', 'Préparation': 'Inaandaa', 'Synchronisé': 'Imesawazishwa', 'en attente': 'zinasubiri',
};

export function translate(text: string, lang: UiLanguage = getUiLanguage()): string {
  if (lang === 'fr') return text;
  const look = (k: string) => (lang === 'sw' ? SW_SYNC[k] ?? SW_GENERATED[k] : EN[k] ?? EN_GENERATED[k]);
  const direct = look(text);
  if (direct) return direct;
  // Tolerate a trailing colon and leading emoji around a known label.
  const m = text.match(/^([^\p{L}\d]*)(.+?)(\s*:)?$/u);
  if (m && (m[1] || m[3])) { const inner = look(m[2]); if (inner) return `${m[1]}${inner}${m[3] ?? ''}`; }
  return text;
}

export function useUiLanguage() {
  const lang = useSyncExternalStore(subscribe, getUiLanguage, () => 'fr' as UiLanguage);
  return { lang, setLang: setUiLanguage, t: (text: string) => translate(text, lang) };
}
