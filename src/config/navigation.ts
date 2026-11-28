import { Home, LayoutDashboard, FilePlus, History, Palette, Users, RefreshCw, Package, Send, CreditCard, Receipt, BarChart3, Building2, KeyRound, FileSignature, FileCode, School, GraduationCap, ClipboardCheck, BookOpen, UsersRound, ClipboardList, DollarSign, Megaphone, Settings, Trash2, Search, SlidersHorizontal, Gift, Truck, BadgeCheck, MessageSquarePlus } from 'lucide-react';

export type NavigationItem = { path: string; label: string; icon: typeof Home; feature?: string };
export const navigationGroups: { label: string; items: NavigationItem[] }[] = [
  { label: 'Vue d’ensemble', items: [
    { path: '/dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
    { path: '/reports', label: 'Rapports', icon: BarChart3, feature: 'reports' },
  ] },
  { label: 'Documents', items: [
    { path: '/create', label: 'Créer un document', icon: FilePlus, feature: 'invoices' },
    { path: '/history', label: 'Tous les documents', icon: History, feature: 'invoices' },
    { path: '/templates', label: 'Modèles de documents', icon: Palette, feature: 'templates' },
  ] },
  { label: 'Clients & services', items: [
    { path: '/clients', label: 'Clients', icon: Users, feature: 'clients' },
    { path: '/subscriptions', label: 'Abonnements', icon: RefreshCw, feature: 'subscriptions' },
    { path: '/paiements-rappels', label: 'Paiements des rappels', icon: BadgeCheck, feature: 'subscriptions' },
    { path: '/stock', label: 'Stock & produits', icon: Package, feature: 'stock' },
    { path: '/fournisseur', label: 'Espace fournisseur', icon: Truck },
  ] },
  { label: 'Paiements & finances', items: [
    { path: '/debts', label: 'Dettes & créances', icon: CreditCard, feature: 'debts' },
    { path: '/expenses', label: 'Dépenses & bénéfices', icon: Receipt },
    { path: '/transfert', label: 'Transfert d’argent', icon: Send },
  ] },
  { label: 'Immobilier', items: [
    { path: '/rentals', label: 'Loyers · Bailleur', icon: Building2 },
    { path: '/mon-loyer', label: 'Loyers · Locataire', icon: KeyRound },
    { path: '/logements', label: 'Logements à louer', icon: Search },
  ] },
  { label: 'Contrats', items: [
    { path: '/contracts', label: 'Tous les contrats', icon: FileSignature, feature: 'contracts' },
    { path: '/contract-templates', label: 'Modèles de contrats', icon: FileCode, feature: 'contracts' },
  ] },
  { label: 'Gestion scolaire', items: [
    { path: '/school', label: 'Année scolaire', icon: School },
    { path: '/school/students', label: 'Élèves', icon: GraduationCap },
    { path: '/school/classes', label: 'Classes', icon: Users },
    { path: '/school/enrollment', label: 'Inscriptions', icon: ClipboardCheck },
    { path: '/school/subjects', label: 'Matières', icon: BookOpen },
    { path: '/school/teachers', label: 'Enseignants', icon: UsersRound },
    { path: '/school/grades', label: 'Notes & bulletins', icon: ClipboardList },
    { path: '/school/fees', label: 'Frais scolaires', icon: DollarSign },
    { path: '/school/announcements', label: 'Annonces', icon: Megaphone },
  ] },
  { label: 'Administration', items: [
    { path: '/team', label: 'Équipe', icon: UsersRound },
    { path: '/mes-fonctionnalites', label: 'Mes fonctionnalités', icon: SlidersHorizontal },
    { path: '/parrainage', label: 'Parrainage', icon: Gift },
    { path: '/settings', label: 'Paramètres', icon: Settings, feature: 'settings' },
    { path: '/trash', label: 'Corbeille', icon: Trash2 },
    { path: '/guide', label: 'Guide d’utilisation', icon: BookOpen },
    { path: '/suggestions', label: 'Suggestions & problèmes', icon: MessageSquarePlus },
  ] },
];