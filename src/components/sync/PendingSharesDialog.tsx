import { useEffect, useState, useCallback } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { MessageCircle, Mail, Send as SendIcon, Phone, Trash2, Share2 } from 'lucide-react';
import { getShareQueue, removeShare, buildShareUrl, QueuedShare, ShareChannel } from '@/lib/shareQueue';
import { toast } from 'sonner';

const channelMeta: Record<ShareChannel, { label: string; icon: any; color: string }> = {
  whatsapp: { label: 'WhatsApp', icon: MessageCircle, color: 'text-green-600' },
  email: { label: 'Email', icon: Mail, color: 'text-blue-600' },
  telegram: { label: 'Telegram', icon: SendIcon, color: 'text-sky-600' },
  sms: { label: 'SMS', icon: Phone, color: 'text-purple-600' },
};

export function PendingSharesDialog() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<QueuedShare[]>([]);

  const refresh = useCallback(() => setItems(getShareQueue()), []);

  useEffect(() => {
    refresh();
    const onChange = () => refresh();
    const onOnline = () => {
      const q = getShareQueue();
      if (q.length > 0) {
        setItems(q);
        setOpen(true);
        toast.info(`${q.length} partage(s) en attente prêt(s) à être envoyé(s)`);
      }
    };
    window.addEventListener('share-queue-changed', onChange);
    window.addEventListener('online', onOnline);
    // On mount, if already online and pending exist, prompt
    if (typeof navigator !== 'undefined' && navigator.onLine && getShareQueue().length > 0) {
      setOpen(true);
    }
    return () => {
      window.removeEventListener('share-queue-changed', onChange);
      window.removeEventListener('online', onOnline);
    };
  }, [refresh]);

  const send = (item: QueuedShare) => {
    const url = buildShareUrl(item);
    window.open(url, '_blank');
    removeShare(item.id);
    refresh();
  };

  const sendAll = () => {
    items.forEach((it, idx) => {
      // Stagger to avoid popup blocker bundling
      setTimeout(() => send(it), idx * 400);
    });
  };

  const dismiss = (id: string) => {
    removeShare(id);
    refresh();
  };

  if (items.length === 0) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Share2 className="w-5 h-5 text-primary" />
            Partages en attente
          </DialogTitle>
          <DialogDescription>
            Vos partages préparés hors ligne. Cliquez pour les envoyer maintenant.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2 max-h-[50vh] overflow-y-auto">
          {items.map((item) => {
            const meta = channelMeta[item.channel];
            const Icon = meta.icon;
            return (
              <div key={item.id} className="flex items-center gap-2 border rounded-lg p-2">
                <Icon className={`w-5 h-5 shrink-0 ${meta.color}`} />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">
                    {meta.label} — {item.invoiceNumber || 'document'}
                  </div>
                  <div className="text-xs text-muted-foreground truncate">
                    {item.clientName || 'sans client'}
                  </div>
                </div>
                <Button size="sm" onClick={() => send(item)}>Envoyer</Button>
                <Button size="icon" variant="ghost" onClick={() => dismiss(item.id)}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            );
          })}
        </div>
        <div className="flex gap-2 pt-2">
          <Button onClick={sendAll} className="flex-1 btn-facelect">Tout envoyer</Button>
          <Button variant="outline" onClick={() => setOpen(false)}>Plus tard</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}