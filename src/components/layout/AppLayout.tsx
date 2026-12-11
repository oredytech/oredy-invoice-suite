import { useState, useMemo, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LogOut, Menu, X, ShieldCheck, CircleHelp, Languages } from 'lucide-react';
import { useAdminStatus } from '@/hooks/useAdminStatus';
import { navigationGroups, NavigationItem } from '@/config/navigation';
import { useUsageModes } from '@/hooks/useUsageModes';
import { isPathInModes } from '@/config/usageModes';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { Button } from '@/components/ui/button';
import { OfflineIndicator } from '@/components/pwa/InstallPrompt';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { useSubscriptionReminders } from '@/hooks/useSubscriptionReminders';
import { usePermissions } from '@/hooks/usePermissions';
import facelecLogo from '@/assets/facelect-logo.png';
import { QuickTour } from './QuickTour';
import { MobileShortcuts } from './MobileShortcuts';
import { SyncProgress } from './SyncProgress';
import { CommercialCalculator } from './CommercialCalculator';
import { AccountSwitcher } from './AccountSwitcher';
import { useUiLanguage } from '@/i18n/uiLanguage';
import { shouldOfferQuickTour, tourStorageKey } from '@/config/quickTour';

interface AppLayoutProps {
  children: React.ReactNode;
}

export default function AppLayout({ children }: AppLayoutProps) {
  const location = useLocation();
  const { signOut, user } = useOfflineAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const { lang, setLang, t } = useUiLanguage();
  const LANGS = { fr: ['FR', 'Français'], en: ['EN', 'English'], sw: ['SW', 'Kiswahili'] } as const;
  const nextLang = lang === 'fr' ? 'en' : lang === 'en' ? 'sw' : 'fr';
  const { isNavVisible, canAccess, sectorConfig } = usePermissions();
  
  useSubscriptionReminders();
  const { isAdmin, suspended } = useAdminStatus();
  const { modes, ready } = useUsageModes();

  const startTour = () => {
    if (window.innerWidth < 1024) setMobileMenuOpen(true);
    setTourOpen(true);
  };
  const closeTour = () => {
    if (user) {
      try { localStorage.setItem(tourStorageKey(user.id), 'seen'); } catch { /* Storage may be unavailable. */ }
    }
    setTourOpen(false);
    setMobileMenuOpen(false);
  };
  useEffect(() => {
    if (!user || !ready) return;
    let seen = false;
    try { seen = !!localStorage.getItem(tourStorageKey(user.id)); } catch { seen = true; }
    if (!shouldOfferQuickTour(user.created_at, seen)) return;
    const timer = window.setInterval(() => {
      // Do not stack the welcome tour over another open dialog.
      if (document.querySelector('[role="dialog"]')) return;
      window.clearInterval(timer);
      startTour();
    }, 800);
    return () => window.clearInterval(timer);
  }, [user?.id, ready]);

  const groups = useMemo(() => {
    const base = navigationGroups
      .map(g => ({ ...g, items: g.items.filter(item => isPathInModes(item.path, modes) && (item.path === '/dashboard' || isNavVisible(item.path)) && (!item.feature || canAccess(item.feature))) }))
      .filter(g => g.items.length > 0);
    return isAdmin ? [{ label: 'Super administrateur', items: [{ path: '/admin', label: 'Console admin', icon: ShieldCheck }] }, ...base] : base;
  }, [isNavVisible, canAccess, isAdmin, modes]);

  if (suspended) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-background">
        <div className="max-w-md w-full rounded-xl border bg-card p-6 text-center space-y-3">
          <h1 className="text-xl font-bold">Compte suspendu</h1>
          <p className="text-muted-foreground text-sm">Votre compte FACELECT a été suspendu par l'administrateur.{suspended.reason ? ` Motif : ${suspended.reason}` : ''}</p>
          <Button onClick={signOut} variant="outline">Déconnexion</Button>
        </div>
      </div>
    );
  }

  // Update client label based on sector
  const getLabel = (item: NavigationItem) => {
    if (item.path === '/clients' && sectorConfig) {
      return sectorConfig.clientLabel;
    }
    return t(item.label);
  };


  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-background">
      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-40 flex items-center justify-between px-3 py-2 facelect-gradient shadow-sm border-b border-white/10">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1 rounded-lg bg-white/10">
            <img src={facelecLogo} alt="FACELECT" className="w-7 h-7 object-contain" />
          </div>
          <div className="leading-tight">
            <h1 className="font-bold text-sm text-white">FACELECT</h1>
            <p className="text-[10px] text-white/70 truncate max-w-[160px]">{sectorConfig?.label || t('Facture Électronique')}</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <OfflineIndicator compact />
          <CommercialCalculator />
          <AccountSwitcher />
          <div className="rounded-full bg-white text-foreground shadow-sm [&_svg]:text-foreground"><NotificationBell /></div>
          <Button
            variant="ghost"
            size="icon"
            aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="text-white hover:bg-white/10"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </Button>
        </div>
        <SyncProgress compact />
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
                  <p className="text-xs text-white/70">{sectorConfig?.label || t('Facture Électronique')}</p>
                </div>
              </div>
            </div>

            <nav aria-label={t('Outils')} className="flex-1 p-4 space-y-4 overflow-y-auto">
              {groups.map((group) => (
                <div key={group.label} className="space-y-1">
                  <p className="px-4 pb-1 text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/45">
                    {t(group.label)}
                  </p>
                  {group.items.map((item) => {
                    const isActive = location.pathname === item.path;
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        data-tour-path={item.path}
                        onClick={() => setMobileMenuOpen(false)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-200 ${
                          isActive
                            ? 'bg-sidebar-primary text-sidebar-primary-foreground shadow-lg'
                            : 'text-sidebar-foreground/80 hover:bg-sidebar-accent'
                        }`}
                      >
                        <Icon className="w-5 h-5 shrink-0" />
                        <span className="min-w-0 font-medium whitespace-normal leading-snug">{getLabel(item)}</span>
                      </Link>
                    );
                  })}
                </div>
              ))}
            </nav>

            <div className="border-t border-sidebar-border p-3 space-y-1.5">
              {user && (
                <p className="text-xs text-sidebar-foreground/60 truncate px-1 pb-1">{user.email}</p>
              )}
              <div className="flex items-center justify-around gap-1">
                <Button variant="ghost" size="icon" aria-label={t('Guide rapide')} title={t('Guide rapide')} onClick={startTour} className="h-11 w-11 text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-white">
                  <CircleHelp className="h-5 w-5" />
                </Button>
                <Button variant="ghost" size="icon" aria-label={LANGS[nextLang][1]} title={LANGS[nextLang][1]} onClick={() => setLang(nextLang)} className="h-11 w-11 text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-white">
                  <Languages className="h-5 w-5" />
                </Button>
                <Button variant="ghost" size="icon" aria-label={t('Déconnexion')} title={t('Déconnexion')} onClick={() => { signOut(); setMobileMenuOpen(false); }} className="h-11 w-11 text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-white">
                  <LogOut className="h-5 w-5" />
                </Button>
              </div>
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
              <p className="text-[11px] text-white/70">{sectorConfig?.label || t('Facture Électronique')}</p>
            </div>
          </div>
        </div>

        <nav aria-label={t('Outils')} className="flex-1 p-3 space-y-4 overflow-y-auto">
          {groups.map((group) => (
            <div key={group.label} className="space-y-1">
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/45">
                {t(group.label)}
              </p>
              {group.items.map((item) => {
                const isActive = location.pathname === item.path;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    data-tour-path={item.path}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 ${
                      isActive
                        ? 'bg-sidebar-primary text-sidebar-primary-foreground shadow-lg'
                        : 'text-sidebar-foreground/80 hover:bg-sidebar-accent'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span className="min-w-0 font-medium text-sm whitespace-normal leading-snug">{getLabel(item)}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>


        <div className="border-t border-sidebar-border p-3 space-y-1.5">
          {user && <p className="text-xs text-sidebar-foreground/60 truncate px-1 pb-1">{user.email}</p>}
          <div className="flex items-center justify-around gap-1">
            <Button variant="ghost" size="icon" aria-label={t('Guide rapide')} title={t('Guide rapide')} onClick={startTour} className="h-10 w-10 text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-white"><CircleHelp className="h-5 w-5" /></Button>
            <Button variant="ghost" size="icon" aria-label={LANGS[nextLang][1]} title={LANGS[nextLang][1]} onClick={() => setLang(nextLang)} className="h-10 w-10 text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-white"><Languages className="h-5 w-5" /></Button>
            <Button variant="ghost" size="icon" aria-label={t('Déconnexion')} title={t('Déconnexion')} onClick={signOut} className="h-10 w-10 text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-white"><LogOut className="h-5 w-5" /></Button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 lg:ml-64 mt-[52px] lg:mt-0 overflow-auto">
        <header className="hidden lg:flex sticky top-0 z-30 items-center gap-3 border-b bg-background/90 backdrop-blur px-8 py-2">
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{(() => { const it = groups.flatMap(g => g.items).find(i => i.path === location.pathname); return it ? getLabel(it) : 'FACELECT'; })()}</p>
            <p className="text-xs text-muted-foreground capitalize">{new Date().toLocaleDateString(lang === 'fr' ? 'fr-FR' : lang === 'sw' ? 'sw' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
          </div>
          <SyncProgress />
          <OfflineIndicator />
          <CommercialCalculator />
          <AccountSwitcher />
          <NotificationBell />
          {user && <span className="hidden xl:inline max-w-[200px] truncate text-xs text-muted-foreground">{user.email}</span>}
        </header>
        <div className="p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">{children}</div>
      </main>
      <MobileShortcuts items={groups.flatMap(g => g.items)} userId={user?.id} getLabel={getLabel} />
      {!suspended && <QuickTour open={tourOpen} items={groups.flatMap(group => group.items).map(item => ({ ...item, label: getLabel(item) }))} onClose={closeTour} />}
    </div>
  );
}
