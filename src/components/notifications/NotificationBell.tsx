import { stripEmoji } from '@/components/common/EmojiIcon';
import { useState } from 'react';
import { Bell, BellRing, Check, CheckCheck, Trash2, X, AlertTriangle, CalendarClock, CreditCard } from 'lucide-react';
import { useNotifications } from '@/hooks/useNotifications';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogTrigger } from '@/components/ui/dialog';
import { useNavigate } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { formatDistanceToNow } from 'date-fns';
import { fr } from 'date-fns/locale';

const typeIcons: Record<string, React.ElementType> = {
  reminder: CalendarClock,
  overdue: AlertTriangle,
  payment: CreditCard,
};

const typeColors: Record<string, string> = {
  reminder: 'bg-primary/10 text-primary',
  overdue: 'bg-destructive/10 text-destructive',
  payment: 'bg-green-500/10 text-green-600',
};

export function NotificationBell() {
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    clearAll,
    requestBrowserPermission,
  } = useNotifications();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const targetOf = (n: { type: string; subscriptionId?: string }) =>
    n.subscriptionId || n.type === 'reminder' ? '/subscriptions' : n.type === 'payment' ? '/paiements-rappels' : '/history';
  const openNotif = (n: { id: string; isRead: boolean; type: string; subscriptionId?: string }) => {
    if (!n.isRead) markAsRead(n.id);
    setOpen(false);
    navigate(targetOf(n));
  };

  const handleOpen = async (isOpen: boolean) => {
    setOpen(isOpen);
    if (isOpen) {
      // Request browser notification permission on first open
      await requestBrowserPermission();
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
          {unreadCount > 0 ? (
            <BellRing className="w-5 h-5 text-primary animate-pulse" />
          ) : (
            <Bell className="w-5 h-5" />
          )}
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex items-center justify-center w-5 h-5 text-[10px] font-bold rounded-full bg-destructive text-destructive-foreground shadow-sm">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[calc(100vw-2rem)] max-w-md p-0 gap-0 overflow-hidden rounded-2xl border-0 shadow-2xl [&>button:last-child]:text-white">
        {/* Header */}
        <div className="facelect-gradient px-5 pt-5 pb-4 text-white">
          <div className="flex items-center gap-3 pr-8">
            <div className="rounded-xl bg-white/15 p-2"><Bell className="h-5 w-5" /></div>
            <div className="min-w-0">
              <DialogTitle className="text-base font-semibold">Notifications</DialogTitle>
              <DialogDescription className="text-xs text-white/75">{unreadCount > 0 ? `${unreadCount} non lue${unreadCount > 1 ? 's' : ''}` : 'Tout est à jour'}</DialogDescription>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            {unreadCount > 0 && (
              <Button variant="ghost" size="sm" onClick={markAllAsRead} className="text-xs h-7 gap-1 rounded-full bg-white/15 text-white hover:bg-white/25 hover:text-white">
                <CheckCheck className="w-3 h-3" />
                Tout lire
              </Button>
            )}
            {notifications.length > 0 && (
              <Button variant="ghost" size="sm" onClick={clearAll} className="text-xs h-7 gap-1 rounded-full bg-white/15 text-white hover:bg-white/25 hover:text-white">
                <Trash2 className="w-3 h-3" /> Tout effacer
              </Button>
            )}
          </div>
        </div>

        {/* Notifications list */}
        <ScrollArea className="max-h-[60vh]">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <Bell className="w-10 h-10 mb-3 opacity-30" />
              <p className="text-sm">Aucune notification</p>
            </div>
          ) : (
            <div className="space-y-2 p-3">
              {notifications.map(notif => {
                const Icon = typeIcons[notif.type] || Bell;
                const colorClass = typeColors[notif.type] || 'bg-muted text-muted-foreground';
                
                return (
                  <div
                    key={notif.id}
                    role="button"
                    tabIndex={0}
                    className={`group flex items-center gap-3 rounded-xl border p-3 transition-all cursor-pointer hover:shadow-md hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      !notif.isRead ? 'bg-primary/5 border-primary/20' : 'bg-card'
                    }`}
                    onClick={() => openNotif(notif)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openNotif(notif); } }}
                  >
                    <div className={`p-2 rounded-lg shrink-0 ${colorClass}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className={`text-sm leading-tight ${!notif.isRead ? 'font-semibold' : 'font-medium'}`}>
                          {stripEmoji(notif.title)}
                        </p>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Supprimer" className="h-6 w-6 shrink-0 text-muted-foreground"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteNotification(notif.id);
                          }}
                        >
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{stripEmoji(notif.message)}</p>
                      <p className="text-[10px] text-muted-foreground/70 mt-1">
                        {formatDistanceToNow(new Date(notif.createdAt), { addSuffix: true, locale: fr })}
                      </p>
                    </div>
                    {!notif.isRead && <div className="w-2 h-2 rounded-full bg-primary shrink-0" />}
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" />
                  </div>
                );
              })}
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
