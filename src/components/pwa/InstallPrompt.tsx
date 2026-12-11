import { useState, useEffect } from 'react';
import { Download, X, Wifi, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useOfflineSync } from '@/hooks/useOfflineSync';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const { online, syncing } = useOfflineSync();

  useEffect(() => {
    // Check if already installed
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
      return;
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowPrompt(true);
    };

    window.addEventListener('beforeinstallprompt', handler);

    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;

    if (outcome === 'accepted') {
      setIsInstalled(true);
    }

    setDeferredPrompt(null);
    setShowPrompt(false);
  };

  if (isInstalled || !showPrompt) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-80 bg-card border rounded-xl shadow-xl p-4 z-50 animate-fade-in">
      <button
        onClick={() => setShowPrompt(false)}
        className="absolute top-2 right-2 text-muted-foreground hover:text-foreground"
      >
        <X className="w-4 h-4" />
      </button>
      
      <div className="flex items-start gap-3">
        <div className="p-2 bg-primary/10 rounded-lg">
          <Download className="w-6 h-6 text-primary" />
        </div>
        <div className="flex-1">
          <h3 className="font-semibold text-sm">Installer FACELECT</h3>
          <p className="text-xs text-muted-foreground mt-1">
            Accédez à l'app hors ligne et recevez vos données automatiquement synchronisées.
          </p>
        </div>
      </div>

      <Button onClick={handleInstall} className="w-full mt-3 btn-oredy" size="sm">
        <Download className="w-4 h-4 mr-2" />
        Installer l'application
      </Button>
    </div>
  );
}

export function OfflineIndicator({ compact = false }: { compact?: boolean }) {
  const { online, syncing } = useOfflineSync();

  if (compact) {
    const label = !online ? 'Hors ligne' : syncing ? 'Synchronisation…' : 'En ligne';
    return <span role="status" aria-label={label} title={label} className="flex h-9 w-5 shrink-0 items-center justify-center"><span className={`h-2.5 w-2.5 rounded-full ring-2 ring-background ${!online ? 'bg-destructive' : syncing ? 'bg-status-unpaid motion-safe:animate-pulse' : 'bg-status-paid'}`} /></span>;
  }

  return (
    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
      online 
        ? syncing 
          ? 'bg-yellow-500/10 text-yellow-600' 
          : 'bg-green-500/10 text-green-600'
        : 'bg-red-500/10 text-red-600'
    }`}>
      {online ? (
        syncing ? (
          <>
            <div className="w-2 h-2 bg-yellow-500 rounded-full animate-pulse" />
            Synchronisation...
          </>
        ) : (
          <>
            <Wifi className="w-3 h-3" />
            En ligne
          </>
        )
      ) : (
        <>
          <WifiOff className="w-3 h-3" />
          Hors ligne
        </>
      )}
    </div>
  );
}
