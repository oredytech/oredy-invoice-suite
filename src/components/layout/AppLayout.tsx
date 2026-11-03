import { useState, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, FilePlus, History, LogOut, Palette, Menu, X, Settings, Users, RefreshCw, Package, FileSignature, CreditCard, Trash2, BarChart3, UsersRound, GraduationCap, BookOpen, ClipboardList, DollarSign, Megaphone, School, ClipboardCheck, Receipt, FileCode, Building2, KeyRound, Send } from 'lucide-react';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { Button } from '@/components/ui/button';
import { OfflineIndicator } from '@/components/pwa/InstallPrompt';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { useSubscriptionReminders } from '@/hooks/useSubscriptionReminders';
import { usePermissions } from '@/hooks/usePermissions';
import facelecLogo from '@/assets/facelect-logo.png';

const navGroups = [
  {
    label: 'Général',
    items: [
      { path: '/', label: 'Tableau de bord', icon: LayoutDashboard },
      { path: '/create', label: 'Créer un document', icon: FilePlus },
      { path: '/history', label: 'Historique', icon: History },
      { path: '/templates', label: 'Mes modèles', icon: Palette },
    ],
  },
  {
    label: 'Commercial',
    items: [
      { path: '/clients', label: 'Clients', icon: Users },
      { path: '/subscriptions', label: 'Abonnements', icon: RefreshCw },
      { path: '/stock', label: 'Stocks', icon: Package },
    ],
  },
  {
    label: 'Finances',
    items: [
      { path: '/transfert', label: 'Transfert d\'argent', icon: Send },
      { path: '/debts', label: 'Dettes', icon: CreditCard },
      { path: '/expenses', label: 'Dépenses & Bénéfices', icon: Receipt },
      { path: '/reports', label: 'Rapports', icon: BarChart3 },
    ],
  },
  {
    label: 'Immobilier',
    items: [
      { path: '/rentals', label: 'Gestion des loyers', icon: Building2 },
      { path: '/mon-loyer', label: 'Mon loyer (locataire)', icon: KeyRound },
    ],
  },
  {
    label: 'Contrats',
    items: [
      { path: '/contracts', label: 'Contrats', icon: FileSignature },
      { path: '/contract-templates', label: 'Modèles de contrats', icon: FileCode },
    ],
  },
  {
    label: 'École',
    items: [
      { path: '/school', label: 'Année scolaire', icon: School },
      { path: '/school/students', label: 'Élèves', icon: GraduationCap },
      { path: '/school/classes', label: 'Classes', icon: Users },
      { path: '/school/enrollment', label: 'Inscriptions', icon: ClipboardCheck },
      { path: '/school/subjects', label: 'Matières', icon: BookOpen },
      { path: '/school/teachers', label: 'Enseignants', icon: UsersRound },
      { path: '/school/grades', label: 'Notes & Bulletins', icon: ClipboardList },
      { path: '/school/fees', label: 'Frais scolaires', icon: DollarSign },
      { path: '/school/announcements', label: 'Annonces', icon: Megaphone },
    ],
  },
  {
    label: 'Administration',
    items: [
      { path: '/settings', label: 'Paramètres', icon: Settings },
      { path: '/team', label: 'Équipe', icon: UsersRound },
      { path: '/trash', label: 'Corbeille', icon: Trash2 },
    ],
  },
];

type NavItem = { path: string; label: string; icon: typeof LayoutDashboard };


interface AppLayoutProps {
  children: React.ReactNode;
}

export default function AppLayout({ children }: AppLayoutProps) {
  const location = useLocation();
  const { signOut, user } = useOfflineAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isNavVisible, sectorConfig } = usePermissions();
  
  useSubscriptionReminders();

  const groups = useMemo(() => {
    return navGroups
      .map(g => ({ ...g, items: g.items.filter(item => isNavVisible(item.path)) }))
      .filter(g => g.items.length > 0);
  }, [isNavVisible]);

  // Update client label based on sector
  const getLabel = (item: NavItem) => {
    if (item.path === '/clients' && sectorConfig) {
      return sectorConfig.clientLabel;
    }
    return item.label;
  };


  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-background">
      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-40 flex items-center justify-between p-4 facelect-gradient border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="p-1.5 rounded-lg bg-white/10">
            <img src={facelecLogo} alt="FACELECT" className="w-8 h-8 object-contain" />
          </div>
          <div>
            <h1 className="font-bold text-base text-white">FACELECT</h1>
            <p className="text-[10px] text-white/70">{sectorConfig?.label || 'Facture Électronique'}</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <NotificationBell />
          <OfflineIndicator />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="text-white hover:bg-white/10"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </Button>
        </div>
      </div>

      {/* Mobile Navigation Overlay */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/50"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="absolute left-0 top-0 bottom-0 w-64 bg-sidebar text-sidebar-foreground flex flex-col shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b border-sidebar-border facelect-gradient">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-white/10">
                  <img src={facelecLogo} alt="FACELECT" className="w-10 h-10 object-contain" />
                </div>
                <div>
                  <h1 className="font-bold text-lg text-white">FACELECT</h1>
                  <p className="text-xs text-white/70">{sectorConfig?.label || 'Facture Électronique'}</p>
                </div>
              </div>
            </div>

            <nav className="flex-1 p-4 space-y-4 overflow-y-auto">
              {groups.map((group) => (
                <div key={group.label} className="space-y-1">
                  <p className="px-4 pb-1 text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/45">
                    {group.label}
                  </p>
                  {group.items.map((item) => {
                    const isActive = location.pathname === item.path;
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-200 ${
                          isActive
                            ? 'bg-sidebar-primary text-sidebar-primary-foreground shadow-lg'
                            : 'text-sidebar-foreground/80 hover:bg-sidebar-accent'
                        }`}
                      >
                        <Icon className="w-5 h-5 shrink-0" />
                        <span className="font-medium truncate">{getLabel(item)}</span>
                      </Link>
                    );
                  })}
                </div>
              ))}
            </nav>

            <div className="p-4 border-t border-sidebar-border">
              {user && (
                <p className="text-xs text-sidebar-foreground/60 mb-3 truncate">{user.email}</p>
              )}
              <Button
                variant="ghost"
                onClick={() => { signOut(); setMobileMenuOpen(false); }}
                className="w-full justify-start text-sidebar-foreground/80 hover:text-white hover:bg-sidebar-accent"
              >
                <LogOut className="w-4 h-4 mr-2" />
                Déconnexion
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 bg-sidebar text-sidebar-foreground flex-col shadow-xl fixed top-0 left-0 bottom-0 z-40">
        <div className="p-5 border-b border-sidebar-border facelect-gradient">
          <div className="flex items-center gap-3">
            <div className="p-1.5 rounded-lg bg-white/10">
              <img src={facelecLogo} alt="FACELECT" className="w-9 h-9 object-contain" />
            </div>
            <div>
              <h1 className="font-bold text-base text-white">FACELECT</h1>
              <p className="text-[11px] text-white/70">{sectorConfig?.label || 'Facture Électronique'}</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-4 overflow-y-auto">
          {groups.map((group) => (
            <div key={group.label} className="space-y-1">
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/45">
                {group.label}
              </p>
              {group.items.map((item) => {
                const isActive = location.pathname === item.path;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 ${
                      isActive
                        ? 'bg-sidebar-primary text-sidebar-primary-foreground shadow-lg'
                        : 'text-sidebar-foreground/80 hover:bg-sidebar-accent'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span className="font-medium text-sm truncate">{getLabel(item)}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>


        <div className="p-3 border-t border-sidebar-border">
          <div className="flex items-center gap-2 mb-1">
            <NotificationBell />
            <OfflineIndicator />
          </div>
          {user && (
            <p className="text-xs text-sidebar-foreground/60 my-2 truncate">{user.email}</p>
          )}
          <Button
            variant="ghost"
            onClick={signOut}
            className="w-full justify-start text-sidebar-foreground/80 hover:text-white hover:bg-sidebar-accent"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Déconnexion
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 lg:ml-64 mt-[72px] lg:mt-0 overflow-auto">
        <div className="p-4 sm:p-6 lg:p-8">{children}</div>
      </main>
    </div>
  );
}
