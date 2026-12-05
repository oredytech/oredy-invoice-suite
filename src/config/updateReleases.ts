import scannerAsset from '@/assets/guide/stock-scanner-live.png.asset.json';
import uploadAsset from '@/assets/guide/upload-file-action.png.asset.json';
import quickTourAsset from '@/assets/guide/quick-tour.png.asset.json';
import mobileBarAsset from '@/assets/guide/mobile-bottom-bar.png.asset.json';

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
    releaseId: '2026-12-03-quick-tour',
    featureId: 'guide-rapide',
    title: 'Découvrir FACELECT avec le guide rapide',
    intro: 'Une courte visite explique les menus essentiels en les mettant en évidence. Elle est proposée aux nouveaux comptes et peut être relancée avec « Guide rapide », dans le menu ou en haut de l’écran sur téléphone. Seuls les outils accessibles à votre compte sont présentés.',
    image: quickTourAsset.url,
    pins: [{ x: 20, y: 21, text: 'Le menu présenté est mis en évidence.' }, { x: 65, y: 47, text: 'Lisez l’explication puis passez au menu suivant.' }],
    steps: ['Lors du premier accès, suivez la visite proposée ou fermez-la pour travailler.', 'Cliquez sur « Suivant » pour découvrir le menu suivant, ou « Retour » pour revenir.', 'Cliquez sur « Terminer » ou sur la croix pour fermer la visite.', 'Relancez-la avec « Guide rapide » dans le menu ; sur téléphone, touchez le point d’interrogation dans la barre du bas.', 'Le lien « Voir le guide complet » ouvre les explications illustrées.'],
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
    releaseId: '2026-12-05-mobile-action-bar',
    featureId: 'barre-outils-mobile',
    title: 'Guide, langue et déconnexion en icônes au bas de l’écran',
    intro: 'Sur téléphone, le guide rapide, le changement de langue et la déconnexion sont regroupés en trois icônes dans une barre fixée en bas de l’écran. Le menu du haut ne contient plus que vos outils et votre adresse, ce qui laisse toute la place aux fonctions.',
    image: mobileBarAsset.url,
    pins: [
      { x: 18, y: 88, text: 'Le point d’interrogation ouvre ou relance le guide rapide.' },
      { x: 50, y: 88, text: 'L’icône de traduction passe de l’anglais au français et inversement.' },
      { x: 82, y: 88, text: 'L’icône de sortie ferme votre session.' },
    ],
    steps: [
      'Sur téléphone, la barre du bas affiche trois icônes : guide, langue et déconnexion.',
      'Touchez le point d’interrogation pour découvrir ou redécouvrir les menus essentiels.',
      'Touchez l’icône de traduction pour changer la langue de l’interface.',
      'Touchez l’icône de sortie pour vous déconnecter.',
      'Le menu du haut reste réservé à vos outils ; la cloche de notification flotte juste au-dessus de la barre.',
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
