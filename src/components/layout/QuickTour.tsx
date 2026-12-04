import { translate } from '@/i18n/uiLanguage';
import { useEffect, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { ArrowLeft, ArrowRight, X, BookOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Dialog, DialogPortal, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { quickTourSteps } from '@/config/quickTour';
import type { NavigationItem } from '@/config/navigation';
import './QuickTour.css';

type Rect = { left: number; top: number; width: number; height: number };
export function QuickTour({ open, items, onClose }: { open: boolean; items: NavigationItem[]; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [viewport, setViewport] = useState({ width: window.innerWidth, height: window.innerHeight });
  const steps = quickTourSteps(items);
  const step = steps[index];

  useEffect(() => { if (open) setIndex(0); }, [open]);
  useEffect(() => {
    if (!open || !step) return;
    const target = [...document.querySelectorAll<HTMLElement>('[data-tour-path]')]
      .find(el => el.dataset.tourPath === step.path && el.getBoundingClientRect().width > 0);
    target?.scrollIntoView({ block: 'center', behavior: 'instant' });
    const measure = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
      const bounds = target?.getBoundingClientRect();
      setRect(bounds ? { left: bounds.left - 4, top: bounds.top - 4, width: bounds.width + 8, height: bounds.height + 8 } : null);
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => { window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); };
  }, [open, step?.path]);

  if (!step) return null;
  const mobile = viewport.width < 1024;
  const width = Math.min(352, viewport.width - 24);
  const above = mobile && !!rect && rect.top + rect.height + 314 > viewport.height;
  const top = rect ? Math.max(12, Math.min(mobile ? (above ? rect.top - 300 : rect.top + rect.height + 14) : rect.top - 12, viewport.height - 300)) : 100;
  const left = mobile ? 12 : Math.min((rect?.left ?? 12) + (rect?.width ?? 0) + 18, viewport.width - width - 12);
  return <Dialog open={open} onOpenChange={value => { if (!value) onClose(); }}>
    <DialogPortal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-transparent" />
      {rect && <div aria-hidden="true" className="quick-tour-spotlight" style={rect} />}
      <DialogPrimitive.Content className="fixed z-[62] rounded-xl border bg-popover text-popover-foreground p-5 shadow-xl outline-none" style={{ top, left, width }} onInteractOutside={event => event.preventDefault()}>
        {rect && !mobile && <span aria-hidden="true" className="quick-tour-arrow -left-2" style={{ top: Math.max(18, Math.min(rect.top + rect.height / 2 - top - 7, 220)) }} />}
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-semibold text-muted-foreground">Guide rapide · {index + 1} / {steps.length}</span>
          <Button size="icon" variant="ghost" aria-label="Fermer le guide rapide" onClick={onClose}><X className="h-4 w-4" /></Button>
        </div>
        <DialogTitle className="text-lg font-semibold mb-2">{step.label}</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground leading-relaxed">{translate(step.description)}</DialogDescription>
        <div className="flex justify-between gap-2 mt-5">
          <Button variant="outline" disabled={index === 0} onClick={() => setIndex(value => value - 1)}><ArrowLeft className="mr-1 h-4 w-4" />{translate('Retour')}</Button>
          <Button onClick={() => index === steps.length - 1 ? onClose() : setIndex(value => value + 1)}>{translate(index === steps.length - 1 ? 'Terminer' : 'Suivant')}<ArrowRight className="ml-1 h-4 w-4" /></Button>
        </div>
        <Button asChild variant="link" className="px-0 mt-2"><Link to="/guide" onClick={onClose}><BookOpen className="mr-2 h-4 w-4" />{translate('Voir le guide complet')}</Link></Button>
      </DialogPrimitive.Content>
    </DialogPortal>
  </Dialog>;
}