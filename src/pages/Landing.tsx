import { EmojiIcon } from '@/components/common/EmojiIcon';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  FileText, Receipt, BarChart3, Users, Package, CreditCard,
  FileSignature, RefreshCw, Globe, ShieldCheck, WifiOff, Sparkles,
  ArrowRight, CheckCircle2, GraduationCap, Menu, X,
  Smartphone, Send, Building2, Bell, Languages, Target, School, Church, Hospital, Home,
} from 'lucide-react';
import { SiteHeader } from '@/components/public/SiteHeader';
import { SiteFooter } from '@/components/public/SiteFooter';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import facelectLogo from '@/assets/facelect-logo.png';
import heroAsset from '@/assets/landing-dashboard-capture.png.asset.json';
const heroImg = heroAsset.url;
import shotDashboard from '@/assets/guide/dashboard.jpg';
import shotCreate from '@/assets/guide/create.jpg';
import shotHistory from '@/assets/guide/history.jpg';
import shotDebts from '@/assets/guide/debts.jpg';
import shotTransfer from '@/assets/guide/transfer.jpg';
import shotSettings from '@/assets/guide/settings.jpg';

const steps = [
  { n: '1', title: 'Créez votre compte', desc: 'Gratuit, en moins d’une minute. Ajoutez votre logo et vos informations.' },
  { n: '2', title: 'Faites votre facture', desc: 'Choisissez un client, ajoutez les articles : le total se calcule tout seul.' },
  { n: '3', title: 'Envoyez et encaissez', desc: 'Partagez par WhatsApp ou email. Votre client paie par Mobile Money.' },
];

export const showcases = [
  { img: shotCreate, tag: 'Factures', title: 'Une facture professionnelle en 2 minutes', desc: 'Remplissez le nom du client et les articles. FACELECT calcule, numérote et met en page pour vous.', points: ['8 types : facture, devis, proforma, reçu…', 'En français, anglais, espagnol ou swahili', 'PDF prêt à imprimer ou à partager'], bg: 'bg-background' },
  { img: shotDashboard, tag: 'Tableau de bord', title: 'Voyez d’un coup d’œil où en est votre argent', desc: 'Ce que vous avez encaissé, ce qu’on vous doit, vos dépenses et votre bénéfice, avec des graphiques simples.', points: ['Revenus et dépenses par mois', 'Raccourcis vers chaque activité', 'Objectifs mensuels'], bg: 'bg-primary/5' },
  { img: shotDebts, tag: 'Dettes & rappels', title: 'Ne perdez plus jamais un paiement', desc: 'Notez qui vous doit et ce que vous devez. Relancez en un clic, avec un lien pour payer.', points: ['Relances WhatsApp et email', 'Rappels automatiques des impayés', 'Historique de chaque modification'], bg: 'bg-secondary/10' },
  { img: shotTransfer, tag: 'Mobile Money', title: 'Recevez et envoyez de l’argent facilement', desc: 'Vos clients paient avec M-Pesa, Airtel, Orange ou MTN. Envoyez aussi de l’argent vers 20 pays africains.', points: ['Argent versé sur votre numéro', 'État des réseaux en direct', 'Conversion de devise automatique'], bg: 'bg-accent/40' },
  { img: shotHistory, tag: 'Documents', title: 'Tous vos documents bien rangés', desc: 'Retrouvez n’importe quelle facture en quelques secondes, même sans internet.', points: ['Recherche et filtres', 'Fonctionne hors ligne', 'Synchronisé dès le retour de la connexion'], bg: 'bg-muted/60' },
  { img: shotSettings, tag: 'Votre entreprise', title: 'Votre image sur chaque document', desc: 'Logo, couleurs, RCCM, ID Nat., NIF : saisis une fois, affichés partout automatiquement.', points: ['Modèles personnalisables', 'Mentions légales à jour', 'Équipe avec permissions'], bg: 'bg-primary/10' },
];

export const features = [
  { icon: FileText, title: '8 types de documents', desc: 'Factures, proformas, devis, reçus, bons, avoirs — avec numérotation automatique.' },
  { icon: Receipt, title: 'Dépenses & Bénéfices', desc: 'Liez chaque dépense à une facture pour calculer automatiquement la rentabilité.' },
  { icon: BarChart3, title: 'Rapports avancés', desc: 'Tableaux, graphiques, exports PDF avec conversions multi-devises fiables.' },
  { icon: Users, title: 'Clients & équipe', desc: 'Carnet d\'adresses, invitations par email, permissions granulaires par module.' },
  { icon: Package, title: 'Stock synchronisé', desc: 'Vos ventes ajustent le stock automatiquement et tracent chaque mouvement.' },
  { icon: CreditCard, title: 'Dettes & rappels', desc: 'Suivi des ventes à crédit avec relances WhatsApp/Email personnalisables.' },
  { icon: FileSignature, title: 'Contrats e-signés', desc: 'Éditeur enrichi, signature électronique multi-parties via lien unique.' },
  { icon: RefreshCw, title: 'Abonnements automatiques', desc: 'Facturation récurrente quotidienne avec rappels J-7 intégrés.' },
  { icon: Globe, title: 'Multi-devises', desc: 'Taux temps réel ou manuel, devise principale globale, conversions partout.' },
  { icon: GraduationCap, title: 'Mode École', desc: 'Élèves, classes, frais scolaires, bulletins et inscriptions en ligne.' },
  { icon: WifiOff, title: '100% hors ligne', desc: 'PWA installable, base locale IndexedDB, sync bi-directionnelle automatique.' },
  { icon: Smartphone, title: 'Paiement Mobile Money', desc: 'Lien de paiement sur chaque facture et dette : M-Pesa, Airtel, Orange, MTN… versé directement sur votre numéro.' },
  { icon: Send, title: 'Transfert d\'argent', desc: 'Envoyez de l\'argent vers 20 pays africains, avec conversion automatique de devise.' },
  { icon: Building2, title: 'Gestion locative', desc: 'Biens, baux signés en ligne, loyers, quittances, états des lieux et espace locataire.' },
  { icon: Bell, title: 'Rappels automatiques', desc: 'Relances email des factures impayées, loyers et abonnements, avec lien de paiement.' },
  { icon: Languages, title: 'Documents multilingues', desc: 'Factures en français, anglais, espagnol et swahili, avec mentions légales (RCCM, ID Nat., NIF).' },
  { icon: Target, title: 'Objectifs & journal', desc: 'Objectifs mensuels, journal d\'activité et historique des modifications des dettes.' },
  { icon: ShieldCheck, title: 'Sécurisé & privé', desc: 'Chaque utilisateur ne voit que ses données. Sauvegarde JSON locale possible.' },
];

export const sectors = [
  { icon: Building2, label: 'Entreprise', desc: 'Factures, devis, stock, dépenses, dettes et équipe.', slug: 'commercants' },
  { icon: School, label: 'École', desc: 'Élèves, classes, frais scolaires, notes et inscriptions en ligne.', slug: 'ecoles' },
  { icon: GraduationCap, label: 'Université', desc: 'Frais académiques, étudiants et reçus de paiement.' },
  { icon: Church, label: 'Église', desc: 'Offrandes, dons, reçus et suivi des contributions.' },
  { icon: Globe, label: 'ONG', desc: 'Dons, dépenses par projet et rapports pour vos bailleurs.' },
  { icon: Hospital, label: 'Hôpital', desc: 'Factures de soins, patients et paiements Mobile Money.' },
  { icon: Home, label: 'Gestion locative', desc: 'Biens, baux, loyers, rappels et espace locataire.', slug: 'bailleurs' },
];

const benefits = [
  'Aucune carte bancaire requise pour démarrer',
  'Fonctionne hors ligne, vos données restent à vous',
  'Téléchargement PDF respectant le format choisi (A4, A5, 80mm)',
  'Modèles personnalisables — modifiez une fois, appliqué partout',
  'Conversion automatique vers votre devise principale',
  'Support pour 6 secteurs d\'activité (entreprise, école, ONG…)',
];

export default function Landing() {

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      {/* Hero */}
      <section className="relative overflow-hidden">
        <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" fill="none">
          <defs>
            <linearGradient id="heroCurve" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="hsl(var(--primary))" />
              <stop offset="100%" stopColor="hsl(var(--secondary))" />
            </linearGradient>
          </defs>
          <g stroke="url(#heroCurve)" strokeWidth="1.5" opacity="0.28">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <path key={i} d={`M-100 ${620 + i * 38} C 300 ${420 + i * 30}, 700 ${880 - i * 20}, 1540 ${380 + i * 34}`} />
            ))}
          </g>
          <g stroke="url(#heroCurve)" strokeWidth="1" opacity="0.18">
            {[0, 1, 2, 3].map((i) => (
              <path key={i} d={`M-100 ${120 + i * 30} C 400 ${-20 + i * 26}, 900 ${300 - i * 18}, 1540 ${60 + i * 28}`} />
            ))}
          </g>
          <circle cx="1280" cy="140" r="180" fill="hsl(var(--primary) / 0.06)" />
          <circle cx="160" cy="780" r="220" fill="hsl(var(--secondary) / 0.06)" />
        </svg>
      <div className="relative container mx-auto px-4 py-10 min-h-[calc(100svh-4rem)] flex items-center">
        <div className="grid w-full md:grid-cols-2 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium mb-4">
              <Sparkles className="w-3 h-3" />
              Facturation électronique
            </div>
            <h1 className="text-4xl md:text-6xl font-bold leading-tight tracking-tight">
              Facturez. <span className="bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">Hors ligne.</span> Partout.
            </h1>
            <p className="mt-5 text-lg text-muted-foreground">
              L'outil tout-en-un pour vos factures, dépenses et clients.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/signup">
                <Button size="lg" className="facelect-gradient text-white gap-2">
                  Commencer gratuitement <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link to="/login">
                <Button size="lg" variant="outline">J'ai déjà un compte</Button>
              </Link>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              <EmojiIcon e="✓" /> Sans carte · <EmojiIcon e="✓" /> Hors ligne · <EmojiIcon e="✓" /> Multi-devises
            </p>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="relative"
          >
            <div className="absolute -inset-4 bg-gradient-to-tr from-primary/20 to-secondary/20 rounded-3xl blur-2xl" />
            <img
              src={heroImg}
              alt="Aperçu du tableau de bord FACELECT"
              width={1440}
              height={900}
              className="relative rounded-2xl shadow-2xl border"
            />
          </motion.div>
        </div>
      </div>
      </section>

      {/* How it works */}
      <section className="facelect-gradient text-white">
        <div className="container mx-auto px-4 py-14">
          <h2 className="text-2xl md:text-3xl font-bold text-center mb-2">Comment ça marche ?</h2>
          <p className="text-center opacity-90 mb-10">Trois étapes, c’est tout.</p>
          <div className="grid md:grid-cols-3 gap-5">
            {steps.map((st) => (
              <div key={st.n} className="rounded-2xl bg-white/10 backdrop-blur p-6 border border-white/20">
                <div className="w-10 h-10 rounded-full bg-white text-primary font-bold flex items-center justify-center mb-3">{st.n}</div>
                <h3 className="font-semibold text-lg mb-1">{st.title}</h3>
                <p className="text-sm opacity-90">{st.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Showcases with screenshots */}
      {showcases.map((sc, i) => (
        <section key={sc.title} className={sc.bg}>
          <div className="container mx-auto px-4 py-14 md:py-20 grid md:grid-cols-2 gap-10 items-center">
            <motion.div initial={{ opacity: 0, x: i % 2 ? 30 : -30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.5 }} className={i % 2 ? 'md:order-2' : ''}>
              <span className="inline-block px-3 py-1 rounded-full bg-primary/15 text-primary text-xs font-semibold mb-3">{sc.tag}</span>
              <h2 className="text-2xl md:text-4xl font-bold leading-tight mb-3">{sc.title}</h2>
              <p className="text-muted-foreground mb-5">{sc.desc}</p>
              <ul className="space-y-2">
                {sc.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2 text-sm"><CheckCircle2 className="w-5 h-5 text-primary shrink-0" />{pt}</li>
                ))}
              </ul>
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }} className="relative">
              <div className="absolute -inset-3 bg-gradient-to-tr from-primary/20 to-secondary/20 rounded-3xl blur-xl" />
              <img src={sc.img} alt={sc.title} loading="lazy" className="relative w-full rounded-2xl border shadow-2xl bg-card" />
            </motion.div>
          </div>
        </section>
      ))}

      {/* Sectors */}
      <section id="secteurs" className="bg-muted/40">
        <div className="container mx-auto px-4 py-12"><h2 className="text-2xl md:text-3xl font-bold text-center mb-2">Conçu pour votre secteur</h2>
        <p className="text-center text-muted-foreground mb-8">Une interface qui s'adapte à votre activité</p>
        <div className="flex flex-wrap justify-center gap-3">
          {sectors.map((s) => (
            <div key={s.label} className="px-5 py-3 rounded-xl border bg-card flex items-center gap-2 shadow-sm">
              <s.icon className="h-6 w-6 text-primary" />
              <span className="font-medium">{s.label}</span>
            </div>
          ))}
        </div>
        <div className="mt-8 text-center"><Link to="/secteurs"><Button variant="outline" className="gap-2">Voir tous les secteurs <ArrowRight className="w-4 h-4" /></Button></Link></div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="bg-background"><div className="container mx-auto px-4 py-16">
        <div className="text-center mb-10">
          <h2 className="text-3xl md:text-4xl font-bold">Et bien plus encore</h2>
          <p className="mt-3 text-muted-foreground max-w-2xl mx-auto">
            De la facture au paiement Mobile Money, en passant par les loyers, les transferts, les contrats et les abonnements.
          </p>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((f, i) => {
            const Icon = f.icon;
            return (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: i * 0.05 }}
              >
                <Card className="border-0 shadow-md hover:shadow-xl transition-shadow h-full rounded-2xl">
                  <CardContent className="p-6">
                    <div className="w-11 h-11 rounded-xl facelect-gradient flex items-center justify-center mb-4">
                      <Icon className="w-5 h-5 text-white" />
                    </div>
                    <h3 className="font-semibold text-lg mb-1">{f.title}</h3>
                    <p className="text-sm text-muted-foreground">{f.desc}</p>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
        </div>
      </section>

      {/* Benefits */}
      <section id="avantages" className="container mx-auto px-4 py-16">
        <div className="rounded-3xl bg-gradient-to-br from-primary/10 via-secondary/5 to-transparent border p-8 md:p-12">
          <div className="grid md:grid-cols-2 gap-8 items-center">
            <div>
              <h2 className="text-3xl md:text-4xl font-bold mb-4">Pourquoi FACELECT ?</h2>
              <p className="text-muted-foreground mb-6">
                Un outil pensé pour les entrepreneurs et les structures qui veulent reprendre le contrôle de leur facturation, sans dépendre d'une connexion permanente.
              </p>
              <ul className="space-y-3">
                {benefits.map((b) => (
                  <li key={b} className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                    <span className="text-sm">{b}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="bg-card rounded-2xl border p-6 shadow-lg">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Revenus du mois</span>
                  <span className="font-bold">12 450 USD</span>
                </div>
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div className="h-full w-3/4 facelect-gradient" />
                </div>
                <div className="grid grid-cols-3 gap-3 text-center pt-4">
                  <div className="bg-muted/50 rounded-xl p-3">
                    <p className="text-xs text-muted-foreground">Factures</p>
                    <p className="font-bold">42</p>
                  </div>
                  <div className="bg-muted/50 rounded-xl p-3">
                    <p className="text-xs text-muted-foreground">Clients</p>
                    <p className="font-bold">18</p>
                  </div>
                  <div className="bg-muted/50 rounded-xl p-3">
                    <p className="text-xs text-muted-foreground">Bénéfice</p>
                    <p className="font-bold text-primary">+34%</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-secondary/10"><div className="container mx-auto px-4 py-16 text-center">
        <h2 className="text-3xl md:text-5xl font-bold mb-4">Prêt à passer au numérique ?</h2>
        <p className="text-muted-foreground mb-8 max-w-xl mx-auto">
          Créez votre compte en moins d'une minute et émettez votre première facture aujourd'hui.
        </p>
        <Link to="/signup">
          <Button size="lg" className="facelect-gradient text-white gap-2">
            Démarrer gratuitement <ArrowRight className="w-5 h-5" />
          </Button>
        </Link>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}