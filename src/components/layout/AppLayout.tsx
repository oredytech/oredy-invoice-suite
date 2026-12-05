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
  const langToggle = (
    <Button variant="ghost" onClick={() => setLang(lang === 'en' ? 'fr' : 'en')} className="w-full justify-start text-sidebar-foreground hover:bg-sidebar-accent" aria-label={t('Langue')}>
      <span className="w-4 mr-2 text-xs font-bold">{lang === 'en' ? 'FR' : 'EN'}</span>{lang === 'en' ? 'Français' : 'English'}
    </Button>
  );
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
          <OfflineIndicator />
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
      </div>

      {/* Mobile notifications: floating bottom-right, above the action bar */}
      <div className="lg:hidden fixed bottom-16 right-4 z-40 rounded-full bg-card border shadow-lg">
        <NotificationBell />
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

            <div className="p-4 border-t border-sidebar-border">
              {user && (
                <p className="text-xs text-sidebar-foreground/60 truncate">{user.email}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile bottom action bar: guide, language and logout as icons only */}
      <div className={`lg:hidden fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around gap-1 border-t border-sidebar-border bg-sidebar px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] shadow-[0_-2px_10px_rgba(0,0,0,0.18)] ${mobileMenuOpen ? 'hidden' : ''}`}>
        <Button variant="ghost" size="icon" aria-label={t('Guide rapide')} title={t('Guide rapide')} onClick={startTour} className="h-11 w-11 text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-white">
          <CircleHelp className="h-5 w-5" />
        </Button>
        <Button variant="ghost" size="icon" aria-label={lang === 'en' ? 'Français' : 'English'} title={lang === 'en' ? 'Français' : 'English'} onClick={() => setLang(lang === 'en' ? 'fr' : 'en')} className="h-11 w-11 text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-white">
          <Languages className="h-5 w-5" />
        </Button>
        <Button variant="ghost" size="icon" aria-label={t('Déconnexion')} title={t('Déconnexion')} onClick={() => { signOut(); setMobileMenuOpen(false); }} className="h-11 w-11 text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-white">
          <LogOut className="h-5 w-5" />
        </Button>
      </div>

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


        <div className="p-3 border-t border-sidebar-border">
          <Button variant="ghost" onClick={startTour} className="w-full justify-start text-sidebar-foreground hover:bg-sidebar-accent"><CircleHelp className="w-4 h-4 mr-2" />{t('Guide rapide')}</Button>
              {langToggle}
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
            {t('Déconnexion')}
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 lg:ml-64 mt-[52px] lg:mt-0 overflow-auto">
        <div className="p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">{children}</div>
      </main>
      {!suspended && <QuickTour open={tourOpen} items={groups.flatMap(group => group.items).map(item => ({ ...item, label: getLabel(item) }))} onClose={closeTour} />}
    </div>
  );
}
