import { SiteHeader } from '@/components/public/SiteHeader';
import { SiteFooter } from '@/components/public/SiteFooter';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, BookOpen, CheckCircle2, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import facelectLogo from '@/assets/facelect-logo.png';
import dashboard from '@/assets/guide/dashboard.jpg';
import create from '@/assets/guide/create.jpg';
import history from '@/assets/guide/history.jpg';
import debts from '@/assets/guide/debts.jpg';
import transfer from '@/assets/guide/transfer.jpg';
import settings from '@/assets/guide/settings.jpg';
import rentals from '@/assets/guide/rentals.jpg';
import templates from '@/assets/guide/templates.jpg';
import templateEditor from '@/assets/guide/template-editor.jpg';
import { UPDATE_RELEASES } from '@/config/updateReleases';

// x / y are percentages of the screenshot where the arrow points.
type Pin = { x: number; y: number; text: string };
type Lesson = { id: string; title: string; intro: string; image: string; extraImages?: { image: string; caption: string }[]; pins: Pin[]; tips?: string[] };

const BASE_LESSONS: Lesson[] = [
  {
    id: 'parametres', title: '1. Configurer votre entreprise', image: settings,
    intro: 'Commencez par renseigner votre entreprise : ces informations apparaissent automatiquement sur tous vos documents.',
    pins: [
      { x: 30, y: 17.7, text: 'Onglet « Entreprise » : nom, email, téléphone, adresse et informations légales (RCCM, ID Nat., NIF).' },
      { x: 42, y: 17.7, text: 'Onglet « Paiements » : indiquez votre numéro Mobile Money pour recevoir l’argent de vos clients.' },
      { x: 54.7, y: 17.7, text: 'Onglet « Rappels » : activez les rappels automatiques des factures impayées.' },
      { x: 60, y: 47.5, text: 'Remplissez les champs puis enregistrez en bas de la page.' },
    ],
    tips: ['Ajoutez votre logo, cachet et signature dans « Modèles de documents ».'],
  },
  {
    id: 'tableau', title: '2. Comprendre le tableau de bord', image: dashboard,
    intro: 'Le tableau de bord résume toute votre activité : revenus, impayés, dépenses et bénéfice.',
    pins: [
      { x: 10, y: 50, text: 'Le menu, rangé par catégories : Documents, Clients, Paiements, Immobilier…' },
      { x: 34, y: 56, text: 'Les graphiques des 6 derniers mois : revenus encaissés et impayés.' },
      { x: 30, y: 93, text: 'Les chiffres clés : total facturé, impayés, dépenses, bénéfice net.' },
      { x: 90, y: 18.6, text: 'Créez une facture en un clic.' },
      { x: 92, y: 6, text: 'Synchroniser : envoie vers le cloud ce que vous avez saisi sans connexion.' },
    ],
    tips: ['FACELECT fonctionne sans internet : tout est enregistré sur votre appareil puis synchronisé.'],
  },
  {
    id: 'facture', title: '3. Créer une facture', image: create,
    intro: 'Facture, proforma, devis, reçu… choisissez le type, le client et ajoutez vos articles.',
    pins: [
      { x: 32, y: 28, text: 'Choisissez le type de document et le modèle (couleurs, logo).' },
      { x: 40.6, y: 59, text: 'Sélectionnez un client enregistré, ou saisissez un nouveau client.' },
      { x: 84, y: 10, text: 'Aperçu : voyez le document final avant de l’envoyer.' },
      { x: 93, y: 10, text: 'Enregistrer le document.' },
      { x: 79, y: 30, text: 'Télécharger en PDF.' },
      { x: 79, y: 47, text: 'Partager directement par WhatsApp, Email, Telegram ou SMS avec un lien de paiement.' },
    ],
    tips: ['Descendez dans le formulaire pour ajouter les articles, la devise et la langue du document (FR, EN, ES, SW).'],
  },
  {
    id: 'documents', title: '4. Retrouver vos documents', image: history,
    intro: 'Tous vos documents sont listés ici, avec leur statut de paiement.',
    pins: [
      { x: 52, y: 17.5, text: 'Recherchez par numéro ou par client, et filtrez par type.' },
      { x: 92.7, y: 34.7, text: 'Voir le document.' },
      { x: 96, y: 34.7, text: 'Partager le document.' },
      { x: 96, y: 48, text: 'Convertir une proforma en facture payée en un clic.' },
    ],
  },
  {
    id: 'dettes', title: '5. Suivre les dettes et créances', image: debts,
    intro: 'Notez ce que vos clients vous doivent, et ce que vous devez aux autres.',
    pins: [
      { x: 40, y: 17, text: '« On me doit » pour vos créances, « Je dois » pour vos propres dettes.' },
      { x: 91.5, y: 7.7, text: 'Ajouter une nouvelle créance ou dette.' },
      { x: 57, y: 80, text: 'Si le paiement Mobile Money échoue, relancez la demande.' },
      { x: 34.5, y: 96, text: 'Enregistrer un paiement reçu (cash ou partiel).' },
    ],
    tips: ['Le bouton « Demander le paiement » envoie au client un lien Mobile Money par WhatsApp.'],
  },
  {
    id: 'transfert', title: '6. Envoyer de l’argent', image: transfer,
    intro: 'Envoyez de l’argent Mobile Money vers 20 pays africains, en trois champs.',
    pins: [
      { x: 52, y: 17, text: 'État des réseaux : vérifiez qu’Orange, Vodacom, Airtel… fonctionnent avant d’envoyer.' },
      { x: 60, y: 39, text: 'Choisissez le pays du destinataire.' },
      { x: 64, y: 45.4, text: 'Tapez son numéro local.' },
      { x: 55.5, y: 57, text: 'Saisissez le montant et la devise : vous voyez les frais et ce que reçoit le destinataire.' },
      { x: 60, y: 75, text: 'Envoyer, puis confirmez sur votre téléphone.' },
    ],
  },
  {
    id: 'loyers', title: '7. Gérer vos loyers (bailleur et locataire)', image: rentals,
    intro: 'Ajoutez vos biens, publiez une annonce, recevez les candidatures et encaissez vos loyers par Mobile Money.',
    pins: [
      { x: 87.5, y: 6.4, text: '« + Bien » : ajoutez un logement. Saisissez ses caractéristiques puis « Rédiger l’annonce avec l’IA », ajoutez des photos et activez « Publier l’annonce ».' },
      { x: 95, y: 6.4, text: '« + Bail » : enregistrez un locataire, son loyer et le jour d’échéance. Le contrat de bail est rédigé automatiquement.' },
      { x: 64, y: 16.5, text: 'Les chiffres clés : biens, baux actifs, loyers encaissés ce mois et impayés.' },
      { x: 47.3, y: 26, text: '« Candidatures » : acceptez ou refusez les personnes qui ont postulé, puis créez leur bail en un clic.' },
      { x: 25.8, y: 40, text: '« Encaisser » : enregistrez un loyer payé en espèces et générez la quittance.' },
      { x: 40, y: 40, text: 'Relancez le locataire par WhatsApp ou email, avec un lien de paiement Mobile Money.' },
      { x: 58.6, y: 40, text: '« Lien locataire » : son espace pour signer le bail, payer et télécharger ses quittances.' },
    ],
    tips: [
      'Rappels automatiques : le locataire reçoit un email 3 jours avant l’échéance, puis chaque semaine en cas de retard.',
      'En cas de retard, vous recevez une alerte dans FACELECT et un email avec un bouton « Relancer sur WhatsApp ».',
      'Votre locataire n’a pas besoin de FACELECT : ajoutez-le avec « Ajouter un locataire » (nom, email, numéro WhatsApp). Il reçoit les rappels et le lien de paiement.',
      'Garantie : indiquez le nombre de mois (3, 6…) et la date de paiement du loyer. Le montant total et la date d’échéance se calculent seuls (ex. payé le 21 octobre 2026 + 3 mois = échéance le 21 janvier 2027). Même calcul dans « Mon logement loué » côté locataire.',
      'Pas encore de logement ? « Ajouter un locataire » vous fait d’abord créer le bien, puis le locataire.',
      'Renseignez en haut de la page « Mon numéro Mobile Money » : les loyers payés via le lien y arrivent directement.',
      'Côté locataire : menu « Loyers · Locataire » pour suivre son loyer, chercher un logement et suivre ses candidatures. Les annonces publiques sont sur la page « Logements à louer ».',
    ],
  },
  {
    id: 'modeles', title: '8. Créer et personnaliser vos modèles', image: templates,
    intro: 'Un modèle donne à vos factures, proformas et reçus votre logo, vos couleurs et votre signature. Toute modification s’applique à tous vos documents.',
    pins: [
      { x: 90.9, y: 7.9, text: '« Nouveau modèle » : choisissez le type de document (facture, proforma, reçu…) et le format (A4, A5, ticket 80 mm).' },
      { x: 32, y: 17.5, text: '« Mes modèles » : les modèles que vous avez créés.' },
      { x: 49.4, y: 17.5, text: '« Modèles officiels » : des modèles prêts à l’emploi que vous pouvez utiliser directement.' },
      { x: 34.4, y: 30, text: 'L’en-tête montre votre nom d’entreprise et le format. « Par défaut » = utilisé automatiquement pour ce type de document.' },
      { x: 27.3, y: 49, text: 'Les couleurs du modèle (principale, secondaire, accent).' },
      { x: 30.5, y: 54.9, text: '« Aperçu » : voyez le rendu du document avant de l’utiliser.' },
      { x: 39.3, y: 54.9, text: 'Crayon : modifiez le logo, la signature, le cachet, les couleurs, le pied de page, la numérotation et les mentions légales.' },
    ],
    tips: [
      'Ajoutez votre logo, signature et cachet une seule fois : ils apparaissent sur chaque document.',
      'Définissez un préfixe de numérotation (ex. FAC-) pour des numéros de factures suivis automatiquement.',
      'Les modifications du modèle se répercutent sur toutes les factures qui l’utilisent.',
    ],
  },
  {
    id: 'edition-modele', title: '9. Éditer un modèle pas à pas', image: templateEditor,
    intro: 'En cliquant sur « Nouveau modèle » ou sur le crayon d’un modèle, l’éditeur s’ouvre. À gauche vous réglez, à droite vous voyez le résultat en direct.',
    pins: [
      { x: 8.8, y: 20.6, text: '« Général » : nom, type de document, titre, logo, signature, cachet et filigrane.' },
      { x: 20, y: 20.6, text: '« Couleurs » : choisissez la couleur principale, secondaire, d’accent et le fond de l’en-tête.' },
      { x: 31.3, y: 20.6, text: '« Mise en page » : format (A4, A5, ticket 80 mm), disposition de l’en-tête, courbes décoratives, mentions légales.' },
      { x: 42.5, y: 20.6, text: '« Pied de page » : site web, téléphone et email affichés en bas de chaque document.' },
      { x: 14, y: 31.8, text: 'Donnez un nom au modèle (obligatoire) pour le retrouver facilement.' },
      { x: 37.3, y: 31.8, text: 'Type de document : facture, proforma, reçu, devis… Un modèle par type.' },
      { x: 25.8, y: 42.8, text: 'Titre en-tête : le nom affiché en haut du document (souvent le nom de votre entreprise).' },
      { x: 14, y: 60.9, text: '« Télécharger » : ajoutez votre logo (PNG ou JPG).' },
      { x: 37.4, y: 60.9, text: 'Ajoutez votre signature scannée ; elle apparaît en bas des documents.' },
      { x: 10.5, y: 69.8, text: 'Glissez pour agrandir ou réduire le logo et la signature.' },
      { x: 25.8, y: 78.8, text: 'Cachet / Sceau : ajoutez le tampon de l’entreprise, il peut se superposer à la signature.' },
      { x: 46.7, y: 87, text: 'Filigrane : activez un texte ou un logo transparent en fond (ex. « PAYÉ », « COPIE »).' },
      { x: 74, y: 56, text: 'Aperçu en temps réel : chaque changement s’affiche ici immédiatement. Enregistrez en bas de la fenêtre.' },
    ],
    tips: [
      'Dans « Mise en page », réglez aussi le préfixe et le prochain numéro de facture (ex. FAC-0001).',
      'Activez « Par défaut » pour que ce modèle soit utilisé automatiquement à chaque nouveau document de ce type.',
      'Un modèle modifié met à jour l’aspect de toutes les factures qui l’utilisent.',
    ],
  },
];

// Releases replace a lesson with the same feature ID, otherwise they are appended.
const LESSONS: Lesson[] = (() => {
  const list = [...BASE_LESSONS];
  const seen = new Set<string>();
  for (const r of UPDATE_RELEASES) {
    if (seen.has(r.featureId)) continue;
    seen.add(r.featureId);
    const lesson: Lesson = { id: r.featureId, title: r.title, intro: r.intro, image: r.image, extraImages: r.extraImages, pins: r.pins, tips: r.steps };
    const i = list.findIndex((l) => l.id === r.featureId);
    if (i >= 0) list[i] = { ...lesson, title: list[i].title }; else list.push({ ...lesson, title: `${list.length + 1}. ${r.title}` });
  }
  return list;
})();

function Annotated({ lesson }: { lesson: Lesson }) {
  const [active, setActive] = useState<number | null>(null);
  return (
    <div className="grid lg:grid-cols-[1fr_340px] gap-6 items-start">
      <div className="relative rounded-xl overflow-hidden border shadow-lg bg-muted">
        <img src={lesson.image} alt={`Capture d’écran : ${lesson.title}`} className="w-full h-auto block" loading="lazy" width={1280} height={800} />
        {lesson.pins.map((p, i) => {
          const left = p.x > 70; // badge sits on the left when the target is near the right edge
          const below = p.y < 15; // badge sits below when the target is near the top edge
          return (
            <button
              key={i}
              type="button"
              aria-label={`Repère ${i + 1}`}
              onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)} onClick={() => setActive(i)}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${p.x}%`, top: `${p.y}%` }}
            >
              <span className={`absolute inset-0 -m-3 rounded-full border-2 border-accent ${active === i ? 'opacity-100' : 'opacity-60'} animate-ping`} />
              <svg className="absolute pointer-events-none text-accent" width="56" height="40" viewBox="0 0 56 40"
                style={{ [left ? 'right' : 'left']: 10, [below ? 'top' : 'bottom']: 8, transform: `scale(${left ? -1 : 1}, ${below ? -1 : 1})` }}>
                <path d="M52 4 C 30 6, 18 16, 10 32" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" />
                <path d="M4 26 L10 34 L17 27" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className={`relative flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold shadow-lg ring-2 ring-background transition-transform ${active === i ? 'scale-125 bg-primary text-primary-foreground' : 'bg-accent text-accent-foreground'}`}
                style={{ transform: `translate(${left ? -46 : 46}px, ${below ? 36 : -36}px)` }}>
                {i + 1}
              </span>
            </button>
          );
        })}
      </div>
      <ol className="space-y-2">
        {lesson.pins.map((p, i) => (
          <li key={i} onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}
            className={`flex gap-3 rounded-xl border p-3 text-sm transition-colors ${active === i ? 'border-primary bg-primary/5' : 'bg-card'}`}>
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground text-xs font-bold">{i + 1}</span>
            <span>{p.text}</span>
          </li>
        ))}
        {lesson.tips?.map((t) => (
          <li key={t} className="flex gap-2 rounded-xl bg-muted p-3 text-sm text-muted-foreground">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-primary mt-0.5" /> {t}
          </li>
        ))}
        {lesson.extraImages?.map(({ image, caption }) => <li key={image}><figure><img src={image} alt={caption} className="w-full h-auto rounded-xl border" loading="lazy" /><figcaption className="mt-2 text-sm text-muted-foreground">{caption}</figcaption></figure></li>)}
      </ol>
    </div>
  );
}

export default function Guide() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      <main className="container mx-auto px-4 py-10 space-y-14 max-w-6xl">
        <section className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-sm text-primary"><BookOpen className="w-4 h-4" />Guide d’utilisation</div>
          <h1 className="text-3xl md:text-5xl font-bold">Prendre en main FACELECT en 10 minutes</h1>
          <p className="text-muted-foreground max-w-2xl mx-auto">Suivez les leçons dans l’ordre. Sur chaque capture, les flèches numérotées montrent où cliquer : survolez un numéro pour voir l’explication.</p>
          <nav aria-label="Sommaire" className="flex flex-wrap justify-center gap-2 pt-4">
            {LESSONS.map((l) => (
              <a key={l.id} href={`#${l.id}`} className="inline-flex items-center rounded-xl border px-3 py-1.5 text-sm hover:bg-muted">{l.title}<ChevronRight className="w-3 h-3 ml-1" /></a>
            ))}
          </nav>
        </section>

        {LESSONS.map((l) => (
          <motion.section key={l.id} id={l.id} className="scroll-mt-20 space-y-4"
            initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-80px' }}>
            <div>
              <h2 className="text-2xl font-bold">{l.title}</h2>
              <p className="text-muted-foreground">{l.intro}</p>
            </div>
            <Annotated lesson={l} />
          </motion.section>
        ))}

        <section className="rounded-xl facelect-gradient p-8 text-center text-primary-foreground space-y-3">
          <h2 className="text-2xl font-bold">Prêt à commencer ?</h2>
          <p>Créez votre compte gratuitement et envoyez votre première facture aujourd’hui.</p>
          <Link to="/signup"><Button variant="secondary">Créer mon compte</Button></Link>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
