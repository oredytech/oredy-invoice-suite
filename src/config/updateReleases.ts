import scannerAsset from '@/assets/guide/stock-scanner-live.png.asset.json';
import uploadAsset from '@/assets/guide/upload-file-action.png.asset.json';
import quickTourAsset from '@/assets/guide/quick-tour.png.asset.json';
import mobileMenuIconsAsset from '@/assets/guide/mobile-menu-icons-frame.png.asset.json';
import localDataAsset from '@/assets/guide/local-data-client-mobile.png.asset.json';

export type ReleasePin = { x: number; y: number; text: string };
export type UpdateRelease = {
  /** Stable ID: never change it, the admin draft registry is keyed on it. */
  releaseId: string;
  /** Guide lesson ID; a release with an existing featureId replaces that lesson. */
  featureId: string;
  title: string;
  intro: string;
  image: string;
  pins: ReleasePin[];
  steps: string[];
};

export const GUIDE_URL = 'https://facelect.com/guide';

export const UPDATE_RELEASES: UpdateRelease[] = [
  {
    releaseId: '2026-12-05-local-first-weak-network',
    featureId: 'donnees-hors-ligne',
    title: 'Vos données disponibles même avec une connexion faible',
    intro: 'Les données déjà conservées sur votre appareil apparaissent sans attendre le serveur, même si les données mobiles sont activées sans forfait. Les nouvelles saisies sont enregistrées sur l’appareil ; leur envoi commence environ deux minutes après, en arrière-plan, lorsque la connexion le permet. Aucune fenêtre de synchronisation ne vous interrompt.',
    image: localDataAsset.url,
    pins: [{ x: 52, y: 65, text: 'Le client enregistré sur cet appareil reste affiché sans attendre internet.' }],
    steps: ['Connectez-vous une première fois avec internet pour que les données disponibles soient copiées sur cet appareil.', 'Ouvrez vos documents, clients, stock, dettes, abonnements ou logements : les données locales apparaissent en premier.', 'Enregistrez vos modifications normalement, avec ou sans connexion.', 'Continuez à travailler : les changements restent en attente si le réseau ne répond pas, puis sont envoyés en arrière-plan.', 'Les paiements Mobile Money, l’envoi réel des emails et les données jamais téléchargées nécessitent toujours internet.'],
  },
  {
    releaseId: '2026-12-03-quick-tour',
    featureId: 'guide-rapide',
    title: 'Découvrir FACELECT avec le guide rapide',
    intro: 'Une courte visite explique les menus essentiels en les mettant en évidence. Elle est proposée aux nouveaux comptes et peut être relancée avec « Guide rapide », dans le menu ou en haut de l’écran sur téléphone. Seuls les outils accessibles à votre compte sont présentés.',
    image: quickTourAsset.url,
    pins: [{ x: 20, y: 21, text: 'Le menu présenté est mis en évidence.' }, { x: 65, y: 47, text: 'Lisez l’explication puis passez au menu suivant.' }],
    steps: ['Lors du premier accès, suivez la visite proposée ou fermez-la pour travailler.', 'Cliquez sur « Suivant » pour découvrir le menu suivant, ou « Retour » pour revenir.', 'Cliquez sur « Terminer » ou sur la croix pour fermer la visite.', 'Relancez-la avec « Guide rapide » dans le menu ; sur téléphone, ouvrez le menu et touchez le point d’interrogation sous votre adresse.', 'Le lien « Voir le guide complet » ouvre les explications illustrées.'],
  },
  {
    releaseId: '2026-12-scanner-live',
    featureId: 'scanner-produit',
    title: 'Scanner un produit avec la caméra',
    intro: 'Dans Stock, le bouton « Scanner » ouvre la caméra dans une fenêtre et reconnaît le produit à partir de son nom ou de son étiquette.',
    image: scannerAsset.url,
    pins: [
      { x: 50, y: 40, text: 'Placez le nom ou l’étiquette du produit dans le cadre : la détection est automatique.' },
      { x: 50, y: 80, text: 'Si la caméra ne lit pas l’étiquette, cherchez le produit par son nom ou sa référence.' },
      { x: 27, y: 91, text: 'Choisissez « Vente » pour vendre ou « Achat » pour enregistrer une entrée de stock.' },
    ],
    steps: ['Ouvrez Stock puis cliquez sur « Scanner ».', 'Autorisez la caméra.', 'Présentez l’étiquette ou le nom du produit.', 'Indiquez la quantité puis validez.'],
  },
  {
    releaseId: '2026-12-upload-action',
    featureId: 'ajout-fichier',
    title: 'Ajouter un fichier ou une photo',
    intro: 'Chaque champ de fichier affiche désormais clairement le bouton « Cliquez pour ajouter un fichier » et le nom du fichier choisi.',
    image: uploadAsset.url,
    pins: [
      { x: 50, y: 25, text: 'Cliquez sur ce bouton pour choisir la photo ou le document sur votre appareil.' },
      { x: 37, y: 8.5, text: 'Les formats acceptés et la taille maximale sont indiqués au-dessus du champ.' },
    ],
    steps: ['Cliquez sur « Cliquez pour ajouter un fichier ».', 'Choisissez le fichier.', 'Vérifiez le nom affiché puis enregistrez.'],
  },
  {
    releaseId: '2026-12-05-mobile-menu-icons',
    featureId: 'barre-outils-mobile',
    title: 'Guide, langue et déconnexion en icônes dans le menu',
    intro: 'Sur téléphone, le guide rapide, le changement de langue et la déconnexion sont trois icônes placées au bas du menu, juste sous votre adresse. La page de travail reste libre : aucune barre n’est ajoutée en bas de l’écran.',
    image: mobileMenuIconsAsset.url,
    pins: [
      { x: 42.1, y: 84.1, text: 'Le point d’interrogation ouvre ou relance le guide rapide.' },
      { x: 50.0, y: 84.1, text: 'L’icône de traduction passe de l’anglais au français et inversement.' },
      { x: 57.9, y: 84.1, text: 'L’icône de sortie ferme votre session.' },
    ],
    steps: [
      'Sur téléphone, touchez l’icône de menu en haut à droite pour ouvrir le menu.',
      'Sous votre adresse, touchez le point d’interrogation pour découvrir ou redécouvrir les menus essentiels.',
      'Touchez l’icône de traduction pour changer la langue de l’interface.',
      'Touchez l’icône de sortie pour vous déconnecter.',
      'La page de travail reste entière : rien ne se superpose en bas de l’écran.',
    ],
  },
];

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function releaseEmail(r: UpdateRelease, origin: string) {
  const img = /^https?:/.test(r.image) ? r.image : origin + r.image;
  const subject = `Nouveauté FACELECT : ${r.title}`;
  const html = `<h2>${esc(r.title)}</h2><p>Bonjour,</p><p>${esc(r.intro)}</p><p><img src="${img}" alt="${esc(r.title)}" style="max-width:100%;border-radius:12px" /></p><p><strong>Comment l’utiliser</strong></p><ol>${r.steps.map((s) => `<li><p>${esc(s)}</p></li>`).join('')}</ol><p>Retrouvez toutes les explications illustrées dans le <a href="${GUIDE_URL}#${r.featureId}">guide FACELECT</a>.</p><p>Merci de votre confiance,<br>L’équipe FACELECT</p>`;
  return { subject, html };
}
