import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Settings2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import type { NavigationItem } from '@/config/navigation';

export const MAX_SHORTCUTS = 4;
const key = (userId?: string) => `facelect-mobile-shortcuts:${userId ?? 'anon'}`;

/** Bottom bar of user-chosen shortcuts on mobile; the choice is remembered per user on this device. */
export function MobileShortcuts({ items, userId, getLabel }: { items: NavigationItem[]; userId?: string; getLabel: (i: NavigationItem) => string }) {
  const location = useLocation();
  const [chosen, setChosen] = useState<string[] | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try { const raw = localStorage.getItem(key(userId)); setChosen(raw ? JSON.parse(raw) : null); } catch { setChosen(null); }
  }, [userId]);
  const paths = (chosen ?? items.slice(0, MAX_SHORTCUTS).map(i => i.path)).filter(p => items.some(i => i.path === p));
  const save = (next: string[]) => { setChosen(next); try { localStorage.setItem(key(userId), JSON.stringify(next)); } catch { /* Storage may be unavailable. */ } };
  const toggle = (p: string) => save(paths.includes(p) ? paths.filter(x => x !== p) : paths.length >= MAX_SHORTCUTS ? paths : [...paths, p]);

  return (
    <>
      <nav aria-label="Raccourcis" className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t bg-card/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
        <div className="flex items-stretch justify-around">
          {paths.map(p => {
            const item = items.find(i => i.path === p)!;
            const Icon = item.icon;
            const active = location.pathname === p;
            return (
              <Link key={p} to={p} aria-current={active ? 'page' : undefined} className={`flex flex-1 min-w-0 flex-col items-center gap-0.5 px-1 py-2 text-[10px] ${active ? 'text-primary font-semibold' : 'text-muted-foreground'}`}>
                <Icon className="h-5 w-5" />
                <span className="w-full truncate text-center">{getLabel(item)}</span>
              </Link>
            );
          })}
          <button type="button" onClick={() => setOpen(true)} className="flex flex-1 min-w-0 flex-col items-center gap-0.5 px-1 py-2 text-[10px] text-muted-foreground">
            <Settings2 className="h-5 w-5" />
            <span className="w-full truncate text-center">Raccourcis</span>
          </button>
        </div>
      </nav>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto rounded-xl">
          <DialogHeader>
            <DialogTitle>Mes raccourcis</DialogTitle>
            <DialogDescription>Choisissez jusqu’à {MAX_SHORTCUTS} outils à afficher en bas de l’écran.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1">
            {items.map(item => {
              const Icon = item.icon; const on = paths.includes(item.path);
              return (
                <label key={item.path} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-muted cursor-pointer">
                  <Checkbox checked={on} disabled={!on && paths.length >= MAX_SHORTCUTS} onCheckedChange={() => toggle(item.path)} />
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{getLabel(item)}</span>
                </label>
              );
            })}
          </div>
          <Button onClick={() => setOpen(false)} className="w-full">Terminé</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
