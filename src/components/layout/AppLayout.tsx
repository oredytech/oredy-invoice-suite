import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, FilePlus, History, Settings, LogOut, Palette } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import oredyLogo from '@/assets/oredy-logo.png';

const navItems = [
  { path: '/', label: 'Tableau de bord', icon: LayoutDashboard },
  { path: '/create', label: 'Créer un document', icon: FilePlus },
  { path: '/history', label: 'Historique', icon: History },
  { path: '/templates', label: 'Mes modèles', icon: Palette },
];

interface AppLayoutProps {
  children: React.ReactNode;
}

export default function AppLayout({ children }: AppLayoutProps) {
  const location = useLocation();
  const { signOut, user } = useAuth();

  return (
    <div className="min-h-screen flex bg-background">
      <aside className="w-64 bg-sidebar text-sidebar-foreground flex flex-col shadow-xl">
        <div className="p-6 border-b border-sidebar-border">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-white/10">
              <img src={oredyLogo} alt="Oredy" className="w-10 h-10 object-contain" />
            </div>
            <div>
              <h1 className="font-bold text-lg text-white">OREDY</h1>
              <p className="text-xs text-sidebar-foreground/70">Technologies</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                  isActive
                    ? 'bg-sidebar-primary text-sidebar-primary-foreground shadow-lg'
                    : 'text-sidebar-foreground/80 hover:bg-sidebar-accent'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="font-medium">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-sidebar-border">
          {user && (
            <p className="text-xs text-sidebar-foreground/60 mb-3 truncate">
              {user.email}
            </p>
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

        <div className="p-4 border-t border-sidebar-border text-center text-xs text-sidebar-foreground/60">
          <p>www.oredytech.com</p>
          <p>+243 851 006 476</p>
        </div>
      </aside>

      <main className="flex-1 overflow-auto p-8">{children}</main>
    </div>
  );
}
