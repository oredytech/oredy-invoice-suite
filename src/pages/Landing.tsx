import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  FileText, Receipt, BarChart3, Users, Package, CreditCard,
  FileSignature, RefreshCw, Globe, ShieldCheck, WifiOff, Sparkles,
  ArrowRight, CheckCircle2, GraduationCap, Menu, X,
  Smartphone, Send, Building2, Bell, Languages, Target,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import facelectLogo from '@/assets/facelect-logo.png';
import heroImg from '@/assets/landing-hero.png';

const features = [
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

const sectors = [
  { icon: '🏢', label: 'Entreprise' },
  { icon: '🏫', label: 'École' },
  { icon: '🎓', label: 'Université' },
  { icon: '⛪', label: 'Église' },
  { icon: '🌍', label: 'ONG' },
  { icon: '🏥', label: 'Hôpital' },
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-md border-b">
        <div className="container mx-auto flex items-center justify-between py-3 px-4">
          <Link to="/" className="flex items-center gap-2">
            <img src={facelectLogo} alt="FACELECT" className="w-8 h-8" />
            <span className="font-bold text-lg">FACELECT</span>
          </Link>
          <nav className="hidden md:flex items-center gap-6 text-sm">
            <a href="#features" className="hover:text-primary transition-colors">Fonctionnalités</a>
            <a href="#secteurs" className="hover:text-primary transition-colors">Secteurs</a>
            <a href="#avantages" className="hover:text-primary transition-colors">Avantages</a>
            <Link to="/guide" className="hover:text-primary transition-colors">Guide</Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/login"><Button variant="ghost" size="sm">Connexion</Button></Link>
            <Link to="/signup" className="hidden md:block"><Button size="sm" className="facelect-gradient text-white">Commencer</Button></Link>
            <Button
              variant="ghost"
              size="icon"
              aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              className="md:hidden"
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>
        {mobileMenuOpen && (
          <nav className="md:hidden border-t bg-background px-4 py-3">
            <div className="flex flex-col gap-1 text-sm">
              <a href="#features" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-muted">Fonctionnalités</a>
              <a href="#secteurs" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-muted">Secteurs</a>
              <a href="#avantages" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-muted">Avantages</a>
              <Link to="/guide" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-muted">Guide d’utilisation</Link>
              <Link to="/signup" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 font-medium text-primary hover:bg-muted">Commencer gratuitement</Link>
            </div>
          </nav>
        )}
      </header>

      {/* Hero */}
      <section className="container mx-auto px-4 py-12 md:py-20">
        <div className="grid md:grid-cols-2 gap-10 items-center">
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
              ✓ Sans carte · ✓ Hors ligne · ✓ Multi-devises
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
              width={1280}
              height={896}
              className="relative rounded-2xl shadow-2xl border"
            />
          </motion.div>
        </div>
      </section>

      {/* Sectors */}
      <section id="secteurs" className="container mx-auto px-4 py-12">
        <h2 className="text-2xl md:text-3xl font-bold text-center mb-2">Conçu pour votre secteur</h2>
        <p className="text-center text-muted-foreground mb-8">Une interface qui s'adapte à votre activité</p>
        <div className="flex flex-wrap justify-center gap-3">
          {sectors.map((s) => (
            <div key={s.label} className="px-5 py-3 rounded-xl border bg-card flex items-center gap-2 shadow-sm">
              <span className="text-2xl">{s.icon}</span>
              <span className="font-medium">{s.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="container mx-auto px-4 py-16">
        <div className="text-center mb-10">
          <h2 className="text-3xl md:text-4xl font-bold">Tout ce qu'il vous faut, dans un seul outil</h2>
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
      <section className="container mx-auto px-4 py-16 text-center">
        <h2 className="text-3xl md:text-5xl font-bold mb-4">Prêt à passer au numérique ?</h2>
        <p className="text-muted-foreground mb-8 max-w-xl mx-auto">
          Créez votre compte en moins d'une minute et émettez votre première facture aujourd'hui.
        </p>
        <Link to="/signup">
          <Button size="lg" className="facelect-gradient text-white gap-2">
            Démarrer gratuitement <ArrowRight className="w-5 h-5" />
          </Button>
        </Link>
      </section>

      {/* Footer */}
      <footer className="border-t mt-10 bg-muted/30">
        <div className="container mx-auto px-4 py-12">
          <div className="grid md:grid-cols-4 gap-8 mb-8">
            <div className="md:col-span-2">
              <div className="flex items-center gap-2 mb-3">
                <img src={facelectLogo} alt="FACELECT" className="w-8 h-8" />
                <span className="font-bold text-lg">FACELECT</span>
              </div>
              <p className="text-sm text-muted-foreground max-w-md">
                Facturation électronique tout-en-un, conçue pour l'Afrique. Multi-devises, multi-secteurs, 100% hors ligne.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-sm mb-3">Produit</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><a href="#features" className="hover:text-primary">Fonctionnalités</a></li>
                <li><a href="#secteurs" className="hover:text-primary">Secteurs</a></li>
                <li><a href="#avantages" className="hover:text-primary">Avantages</a></li>
                <li><Link to="/guide" className="hover:text-primary">Guide d’utilisation</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-sm mb-3">Compte</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><Link to="/login" className="hover:text-primary">Connexion</Link></li>
                <li><Link to="/signup" className="hover:text-primary">Inscription</Link></li>
              </ul>
            </div>
          </div>
          <div className="border-t pt-6 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
            <span>© {new Date().getFullYear()} FACELECT — Facture Électronique. Tous droits réservés.</span>
            <span>Conçu avec ❤️ pour les entrepreneurs africains.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}