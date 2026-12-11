import scannerAsset from '@/assets/guide/stock-scanner-live.png.asset.json';
import uploadAsset from '@/assets/guide/upload-file-action.png.asset.json';
import quickTourAsset from '@/assets/guide/quick-tour.png.asset.json';
import mobileMenuIconsAsset from '@/assets/guide/mobile-menu-icons-frame.png.asset.json';
import debtHistoryAsset from '@/assets/guide/guide-debt-history.png.asset.json';
import localDataAsset from '@/assets/guide/local-data-client-mobile.png.asset.json';
import freeTemplateStudioAsset from '@/assets/guide/guide-free-template-studio.png.asset.json';
import reportsMobileAsset from '@/assets/guide/guide-reports-mobile.png.asset.json';
import syncDeviceAsset from '@/assets/guide/guide-sync-device-desktop.png.asset.json';
import syncMobileAsset from '@/assets/guide/guide-sync-device-mobile.png.asset.json';
import deviceFolderAsset from '@/assets/guide/guide-device-folder.png.asset.json';
import deviceSecurityAsset from '@/assets/guide/guide-device-security.png.asset.json';
import deviceLockAsset from '@/assets/guide/guide-device-lock-mobile.png.asset.json';
import visibleFolderAsset from '@/assets/guide/guide-visible-device-folder.png.asset.json';
import visibleRenewAsset from '@/assets/guide/guide-visible-folder-renew.png.asset.json';
import calculatorAsset from '@/assets/guide/calculator-mobile.png.asset.json';
import commerceAsset from '@/assets/guide/calculator-commerce.png.asset.json';
import accountsAsset from '@/assets/guide/accounts-two-compact.png.asset.json';

export type ReleasePin = { x: number; y: number; text: string };
export type UpdateRelease = {
  /** Stable ID: never change it, the admin draft registry is keyed on it. */
  releaseId: string;
  /** Guide lesson ID; a release with an existing featureId replaces that lesson. */
  featureId: string;
  title: string;
  intro: string;
  image: string;
  extraImages?: { image: string; caption: string }[];
  pins: ReleasePin[];
  steps: string[];
};

export const GUIDE_URL = 'https://facelect.com/guide';

export const UPDATE_RELEASES: UpdateRelease[] = [
  {
    releaseId: '2026-12-11-calculator-accounts',
    featureId: 'calculatrice-comptes',
    title: 'Calculatrice commerciale et changement de compte',
    intro: 'L’en-tête donne accès à une calculatrice utilisable hors ligne et à deux comptes FACELECT sur le même appareil. Sur téléphone, la connexion apparaît sous forme de point pour laisser les icônes visibles. Le changement de compte exige internet et le mot de passe du compte choisi ; aucune donnée ni facture n’est modifiée par la calculatrice.',
    image: calculatorAsset.url,
    extraImages: [{ image: commerceAsset.url, caption: 'Commerce : TVA, remise, marge sur prix de vente et monnaie à rendre.' }, { image: accountsAsset.url, caption: 'Deux comptes mémorisés par leurs adresses uniquement ; accès protégé par reconnexion.' }],
    pins: [],
    steps: [
      'Cliquez sur l’icône Calculatrice dans l’en-tête, sur téléphone ou ordinateur. Elle fonctionne aussi sans internet.',
      'Utilisez les quatre opérations, le pourcentage, le changement de signe et la mémoire MC, MR, M+ et M−. Pour ajouter 10 % à 200, saisissez 200 + 10 % puis = : le résultat est 220.',
      'Dans Commerce, choisissez TVA ou Remise, puis entrez le montant et le taux. Les montants commerciaux sont arrondis à deux décimales.',
      'Pour Marge, entrez le prix d’achat et la marge souhaitée sur le prix de vente : un achat de 80 et une marge de 20 % donnent un prix de vente de 100. Monnaie calcule le montant reçu moins le montant à payer ; un résultat négatif indique un paiement insuffisant.',
      'Cliquez sur l’icône Changer de compte, puis Ajouter un compte. Entrez l’email et le mot de passe d’un compte existant. Enregistrez vos saisies avant de confirmer le changement.',
      'Choisissez ensuite l’une des deux adresses et entrez son mot de passe pour ouvrir ce compte avec internet. Les données restent séparées. Retirer ce compte de la liste ne supprime pas ses données ; une déconnexion volontaire retire le compte actif de cette liste.',
      'Sur téléphone, le point vert indique la connexion réseau, le point rouge l’absence de réseau et le point animé une synchronisation en cours. Ce signal ne garantit pas que le serveur répond ; la ligne sous l’en-tête garde la progression des opérations.',
    ],
  },
  {
    releaseId: '2026-12-09-visible-device-folder',
    featureId: 'donnees-hors-ligne',
    title: 'Copie automatique dans un dossier visible et accès hors ligne',
    intro: 'Après votre première connexion, FACELECT garde les données sans expiration imposée et les copie automatiquement dans son dossier privé facelect_database. Vous pouvez maintenant autoriser une copie supplémentaire dans un dossier visible sur les navigateurs compatibles. Chaque compte a son propre fichier JSON, mis à jour après les modifications, même sans internet. Les deux copies restent distinctes : une autorisation visible retirée ne bloque pas la sauvegarde privée.',
    image: visibleFolderAsset.url,
    extraImages: [{ image: visibleRenewAsset.url, caption: 'Lorsque l’autorisation est retirée, la copie visible le signale ; autorisez à nouveau le dossier pour reprendre.' }, { image: deviceSecurityAsset.url, caption: 'La protection facultative de l’appareil reste disponible dans Paramètres > Stockage.' }],
    pins: [{ x: 26, y: 59, text: 'La dernière copie visible indique un enregistrement réussi, distinct du dossier privé.' }],
    steps: [
      'Connectez-vous une première fois avec internet et laissez vos données se télécharger. Les données locales ne comportent aucune date d’expiration imposée par FACELECT.',
      'Dans Paramètres > Sync, cliquez sur Ajouter un dossier visible, choisissez un emplacement et autorisez sa lecture et son écriture. FACELECT y crée facelect_database avec un fichier JSON distinct par compte. Cette option nécessite un navigateur compatible, comme Chrome ou Edge sur ordinateur.',
      'Continuez votre travail avec ou sans internet. Vos changements sont d’abord enregistrés sur l’appareil puis copiés automatiquement, généralement sous cinq secondes tant que FACELECT reste ouvert. La date de dernière copie visible confirme le succès ; aucun nouveau choix de dossier n’est demandé à chaque modification.',
      'Si le navigateur retire l’autorisation, cliquez sur Autoriser à nouveau le dossier. En cas de dossier inaccessible, vérifiez son emplacement ; la copie privée reste active et la copie visible sera retentée automatiquement. Changer le dossier visible choisit une nouvelle destination sans supprimer l’ancienne copie.',
      'Le dossier privé est vérifié avant l’affichage pour restaurer un cache vide sans remplacer vos modifications actuelles. Pour une copie visible conservée après effacement du navigateur, reconnectez-vous au même compte puis utilisez Importer JSON sur un stockage vide. Les identifiants de connexion au serveur ne sont pas exportés.',
      'Dans Paramètres > Stockage, vous pouvez activer une protection locale par mot de passe ou reconnaissance de l’appareil lorsque disponible. Le verrouillage préserve les formulaires mais ne chiffre pas les fichiers JSON : gardez le dossier visible dans un emplacement privé.',
      'La toute première installation demande internet. Le dossier privé peut disparaître après effacement du navigateur ; la copie visible dépend de votre appareil et de votre emplacement de sauvegarde. Une déconnexion volontaire retire l’accès automatique, et une session distante révoquée exige une reconnexion pour synchroniser. Les paiements, emails et invitations nécessitent internet.',
    ],
  },
  {
    releaseId: '2026-12-08-device-folder-lock',
    featureId: 'donnees-hors-ligne',
    title: 'Dossier local permanent et protection de votre appareil',
    intro: 'Après une première connexion avec internet, FACELECT conserve votre accès local et copie automatiquement les données gérées hors ligne en JSON dans un dossier privé facelect_database, séparé par compte. Les documents, clients, produits, dettes, abonnements, dépenses, logements et opérations en attente n’ont aucune date d’expiration imposée par FACELECT. Le dossier est vérifié avant l’affichage pour restaurer un cache vide ; une copie précédente permet de récupérer un fichier endommagé. Le téléchargement automatique et la ligne de progression mobile restent actifs.',
    image: deviceFolderAsset.url,
    extraImages: [{ image: deviceSecurityAsset.url, caption: 'Paramètres > Stockage : ajoutez une protection facultative.' }, { image: deviceLockAsset.url, caption: 'Le déverrouillage local fonctionne sans connexion au serveur.' }],
    pins: [{ x: 23, y: 45, text: 'Le dossier privé est créé automatiquement ; la date indique la dernière copie réussie.' }],
    steps: [
      'Ouvrez FACELECT avec internet et connectez-vous une première fois sur cet appareil. Laissez les données se télécharger automatiquement.',
      'Dans Paramètres > Sync, consultez facelect_database et la dernière copie JSON. Le dossier privé est réservé au navigateur : il ne se trouve pas dans le dossier Documents du téléphone.',
      'Travaillez normalement avec ou sans connexion. Les changements sont sauvegardés sur l’appareil d’abord, copiés en JSON puis envoyés au serveur après environ deux minutes quand il répond. Les pourcentages correspondent aux téléchargements et envois réussis.',
      'Dans Paramètres > Stockage, vous pouvez définir un mot de passe local, ou activer la reconnaissance de l’appareil lorsque disponible : empreinte, visage ou code de l’appareil selon le navigateur. Cette protection est facultative, fonctionne hors ligne et ne chiffre pas les fichiers JSON.',
      'Le bouton Verrouiller ferme l’accès visible sans effacer une saisie en cours. Au retour dans l’application, votre protection locale est demandée ; elle ne constitue pas une nouvelle connexion au compte. En cas d’oubli, la récupération exige le mot de passe du compte et internet.',
      'Vous pouvez exporter une copie JSON. Sur un navigateur compatible, Ajouter un dossier visible exige votre autorisation une première fois et crée une copie supplémentaire dans facelect_database ; si le navigateur retire l’autorisation, il faudra l’accorder à nouveau. L’importation de la nouvelle sauvegarde est réservée à un stockage local vide et au même compte.',
      'Ne supprimez pas les données du navigateur si vous voulez garder le dossier privé : aucun site ne garantit sa conservation après un effacement, une désinstallation ou un changement d’appareil. Une déconnexion volontaire retire l’accès automatique ; une session distante révoquée nécessite une reconnexion pour synchroniser. La toute première installation exige internet, et la réouverture sans internet nécessite la version publiée. Les paiements, emails et invitations nécessitent toujours internet.',
    ],
  },
  {
    releaseId: '2026-12-08-device-auto-download',
    featureId: 'donnees-hors-ligne',
    title: 'Téléchargement automatique et reprise sur votre appareil',
    intro: 'Après votre première connexion avec internet, FACELECT télécharge automatiquement vos documents, modèles personnels, profil, clients, produits, dettes, abonnements, services, contrats, dépenses et logements, même sans ouvrir leurs pages. Les données enregistrées sur cet appareil restent accessibles après une coupure ou une expiration de la connexion distante. Les nouvelles saisies sont conservées localement avant leur envoi différé.',
    image: syncDeviceAsset.url,
    extraImages: [{ image: syncMobileAsset.url, caption: 'Sur téléphone : une ligne de 4 px sous l’en-tête affiche la progression.' }],
    pins: [{ x: 64, y: 3, text: 'Le pourcentage progresse après les téléchargements réussis et tient aussi compte des envois en attente.' }],
    steps: [
      'Ouvrez FACELECT avec internet et connectez-vous une première fois sur cet appareil.',
      'Laissez les données se télécharger automatiquement. Sur ordinateur, consultez le pourcentage dans l’en-tête ; sur téléphone, observez la ligne fine sous l’en-tête.',
      'Une connexion faible conserve les données déjà présentes et les téléchargements reprennent en arrière-plan ; un échec ne devient pas un faux 100 %.',
      'Saisissez normalement vos clients, documents et autres données gérées localement. Les changements sont conservés sur l’appareil puis envoyés après environ deux minutes lorsque le serveur répond.',
      'Retrouvez vos données téléchargées sans ressaisir le mot de passe. La déconnexion volontaire retire cet accès ; une session révoquée peut nécessiter une nouvelle connexion pour synchroniser, sans supprimer les données locales.',
      'Publiez cette version pour la réouverture sans internet : l’aperçu de l’éditeur ne conserve volontairement pas les pages. La toute première ouverture sur un appareil vierge nécessite toujours internet. Les paiements Mobile Money, emails, invitations et certaines opérations scolaires nécessitent encore internet.',
    ],
  },
  {
    releaseId: '2026-12-06-reports-mobile',
    featureId: 'rapports-mobile',
    title: 'Consulter les rapports sur téléphone',
    intro: 'La page Rapports est réorganisée pour les petits écrans : la devise et la période occupent une première ligne, les exports JSON et PDF une seconde. Les cartes conservent les montants longs sans déborder, les totaux passent proprement à la ligne et les catégories se parcourent horizontalement.',
    image: reportsMobileAsset.url,
    pins: [
      { x: 22, y: 19, text: 'Choisissez la devise et la période dans deux champs de même largeur.' },
      { x: 65, y: 25, text: 'Les exports JSON et PDF restent entièrement visibles et accessibles.' },
      { x: 45, y: 92, text: 'Faites glisser la rangée pour afficher Ventes, Dettes, Stock, Abonnements et Transferts.' },
    ],
    steps: [
      'Ouvrez Rapports depuis le menu.',
      'Choisissez la devise d’affichage et la période dans les deux champs supérieurs.',
      'Utilisez JSON ou PDF sur la seconde ligne pour exporter le rapport.',
      'Faites glisser la rangée des catégories vers la gauche ou la droite, puis touchez Ventes, Dettes, Stock, Abonnements ou Transferts.',
      'Faites défiler la page pour consulter les cartes, les graphiques et les totaux ; les montants longs passent à la ligne sans agrandir la page.',
    ],
  },
  {
    releaseId: '2026-12-05-free-template-studio',
    featureId: 'edition-modele',
    title: 'Créer un modèle avec l’atelier visuel libre',
    intro: 'L’atelier libre transforme la création de modèles en un canevas visuel : textes, images, formes, lignes, articles et informations dynamiques se placent librement sur la page. Le mode automatique reste disponible et les modèles existants ne changent pas.',
    image: freeTemplateStudioAsset.url,
    pins: [
      { x: 27, y: 7.6, text: 'Activez « Atelier libre » ; le mode automatique reste accessible à côté.' },
      { x: 12, y: 18.6, text: 'Ajoutez textes, images, formes, lignes, articles ou champs dynamiques.' },
      { x: 46, y: 41, text: 'Glissez les blocs, utilisez la poignée pour les redimensionner et double-cliquez sur un texte pour le modifier.' },
      { x: 87, y: 41, text: 'Réglez le contenu, les couleurs, la rotation, l’opacité et l’ordre des calques.' },
    ],
    steps: [
      'Ouvrez Modèles de documents, créez un modèle ou modifiez-en un, puis choisissez « Atelier libre ».',
      'Ajoutez un texte, une image, une forme, une ligne, le tableau des articles ou un champ dynamique depuis la barre d’outils.',
      'Glissez le bloc pour le déplacer et tirez sa poignée inférieure droite pour le redimensionner. Double-cliquez sur un texte pour écrire directement sur la page.',
      'Utilisez le panneau latéral pour modifier les couleurs, la taille, la rotation, l’opacité, l’alignement et les calques. Les boutons Annuler et Rétablir permettent de revenir en arrière.',
      'Les champs dynamiques affichent automatiquement le client, la date, les articles, les totaux, l’avance, le solde ou l’identité de l’entreprise sur chaque document.',
      'Enregistrez le modèle : sa nouvelle mise en page s’applique aux documents qui l’utilisent et au PDF. Le tableau des articles crée des pages supplémentaires lorsque c’est nécessaire.',
    ],
  },
  {
    releaseId: '2026-12-05-debt-addition-history',
    featureId: 'dettes',
    title: 'Suivre les dettes, créances et ajouts de montant',
    intro: 'Dans « On me doit » et « Je dois », chaque ajout de montant figure dans l’historique avec sa date, sa devise, l’ancien total et le nouveau solde. Une description facultative précise la raison de l’ajout. L’historique est accessible directement depuis l’icône en forme d’horloge sur chaque carte, y compris hors connexion.',
    image: debtHistoryAsset.url,
    pins: [
      { x: 8.8, y: 66.7, text: 'Cette icône ouvre directement l’historique de la dette ou de la créance.' },
      { x: 50, y: 59, text: 'La description de l’ajout est facultative et reste associée à cet ajout.' },
      { x: 82, y: 52, text: 'Retrouvez le montant ajouté, la description et les totaux avant et après.' },
    ],
    steps: [
      'Ouvrez Dettes & créances puis choisissez « On me doit » ou « Je dois ».',
      'Cliquez sur « Ajouter un montant » sur la carte concernée.',
      'Saisissez le montant ; pour une créance, vous pouvez aussi choisir un produit ou service et sa quantité pour calculer le montant automatiquement.',
      'Ajoutez une description si nécessaire, puis confirmez l’ajout. Les paiements déjà enregistrés restent conservés.',
      'Cliquez sur l’icône Historique de la carte pour retrouver chaque ajout et ses détails ; cet historique est aussi disponible dans la fenêtre de modification.',
      'Les ajouts et leur historique sont enregistrés sur cet appareil avant leur synchronisation en arrière-plan.',
    ],
  },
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
  const publicOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(origin) ? 'https://id-preview--69590037-cc5b-4366-9d6b-4baf1c529903.lovable.app' : origin;
  const img = /^https?:/.test(r.image) ? r.image : publicOrigin + r.image;
  const subject = `Nouveauté FACELECT : ${r.title}`;
  const extras = (r.extraImages || []).map(({ image, caption }) => `<p><img src="${/^https?:/.test(image) ? image : publicOrigin + image}" alt="${esc(caption)}" style="max-width:100%;border-radius:12px" /></p><p>${esc(caption)}</p>`).join('');
  const html = `<h2>${esc(r.title)}</h2><p>Bonjour,</p><p>${esc(r.intro)}</p><p><img src="${img}" alt="${esc(r.title)}" style="max-width:100%;border-radius:12px" /></p>${extras}<p><strong>Comment l’utiliser</strong></p><ol>${r.steps.map((s) => `<li><p>${esc(s)}</p></li>`).join('')}</ol><p>Retrouvez toutes les explications illustrées dans le <a href="${GUIDE_URL}#${r.featureId}">guide FACELECT</a>.</p><p>Merci de votre confiance,<br>L’équipe FACELECT</p>`;
  return { subject, html };
}
