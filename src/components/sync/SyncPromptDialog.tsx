import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Cloud, CloudDownload, CloudUpload, X, RefreshCw } from 'lucide-react';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { useOfflineSync } from '@/hooks/useOfflineSync';
import { getPendingSyncItems } from '@/lib/dataSyncManager';
import { toast } from 'sonner';

export function SyncPromptDialog() {
  const { user, isOnline, isSyncing, syncData } = useOfflineAuth();
  const { initialSync, syncing } = useOfflineSync();
  const [open, setOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    if (!user || !isOnline) return;
    const flagKey = `sync-prompt-shown-${user.id}`;
    if (sessionStorage.getItem(flagKey)) return;

    (async () => {
      try {
        const pending = await getPendingSyncItems();
        setPendingCount(pending.length);
        // Show every login (once per session)
        sessionStorage.setItem(flagKey, '1');
        setOpen(true);
      } catch (e) {
        console.error(e);
      }
    })();
  }, [user, isOnline]);

  const handlePush = async () => {
    await syncData();
    toast.success('Données locales envoyées vers le cloud');
    setOpen(false);
  };

  const handlePull = async () => {
    await initialSync();
    toast.success('Données du cloud récupérées');
    setOpen(false);
  };

  if (!user || !isOnline) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Cloud className="w-5 h-5 text-primary" />
            Synchronisation des données
          </DialogTitle>
          <DialogDescription>
            Vous êtes connecté. Choisissez comment synchroniser vos données entre cet appareil et le cloud.
            {pendingCount > 0 && (
              <span className="block mt-2 text-amber-600 font-medium">
                {pendingCount} modification(s) locale(s) en attente d'envoi.
              </span>
            )}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <Button onClick={handlePush} disabled={isSyncing || syncing} className="justify-start gap-3 h-auto py-3 whitespace-normal bg-gradient-to-r from-primary to-secondary text-white">
            <CloudUpload className="w-5 h-5 shrink-0" />
            <div className="text-left">
              <div className="font-semibold">Envoyer vers le cloud</div>
              <div className="text-xs opacity-90">Mes données locales écrasent le cloud</div>
            </div>
          </Button>
          <Button onClick={handlePull} disabled={isSyncing || syncing} variant="outline" className="justify-start gap-3 h-auto py-3 whitespace-normal">
            <CloudDownload className="w-5 h-5 shrink-0" />
            <div className="text-left">
              <div className="font-semibold">Récupérer depuis le cloud</div>
              <div className="text-xs text-muted-foreground">Met à jour cet appareil avec les données du cloud</div>
            </div>
          </Button>
          <Button onClick={() => setOpen(false)} variant="ghost" className="justify-start gap-3 h-auto py-3 whitespace-normal">
            <X className="w-5 h-5 shrink-0" />
            <div className="text-left">
              <div className="font-semibold">Plus tard</div>
              <div className="text-xs text-muted-foreground">Continuer sans synchroniser maintenant</div>
            </div>
          </Button>
        </div>
        {(isSyncing || syncing) && (
          <DialogFooter>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <RefreshCw className="w-4 h-4 animate-spin" />
              Synchronisation en cours...
            </div>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}