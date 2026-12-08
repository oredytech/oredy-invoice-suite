import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { CloudUpload, CheckCircle2, CloudOff } from 'lucide-react';
import { getSyncQueue } from '@/lib/offlineDatabase';
import { useOfflineSync } from '@/hooks/useOfflineSync';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { getDownloadSnapshot, subscribeDownloads } from '@/lib/downloadProgress';
import { useUiLanguage } from '@/i18n/uiLanguage';

/** Shows how much of the local queue has reached the server, as a percentage. */
export function SyncProgress({ compact = false }: { compact?: boolean }) {
  const { online, syncing } = useOfflineSync();
  const { user } = useOfflineAuth();
  const { t } = useUiLanguage();
  const downloads = useSyncExternalStore(subscribeDownloads, getDownloadSnapshot);
  const ownDownloads = downloads.userId === user?.id;
  const [pending, setPending] = useState(0);
  const baseline = useRef(0);
  useEffect(() => {
    let alive = true;
    const read = () => getSyncQueue().then(q => { if (alive) setPending(q.filter(item => item.data.userId === user?.id).length); }).catch(() => {});
    read();
    const t = window.setInterval(read, 3000);
    return () => { alive = false; window.clearInterval(t); };
  }, [syncing, user?.id]);
  if (pending > baseline.current) baseline.current = pending;
  if (pending === 0) baseline.current = 0;
  const uploadPct = baseline.current ? Math.round(((baseline.current - pending) / baseline.current) * 100) : 100;
  const pct = ownDownloads ? Math.min(downloads.percent, uploadPct) : 0;
  const active = syncing || (ownDownloads && downloads.active);
  const label = !online ? t('Hors ligne · données locales') : ownDownloads && downloads.active ? t('Téléchargement') : ownDownloads && downloads.failed ? t('Connexion faible · reprise automatique') : pending ? `${pending} ${t('en attente')}` : pct === 100 ? t('Synchronisé') : t('Préparation');
  const Icon = !online ? CloudOff : pct === 100 ? CheckCircle2 : CloudUpload;
  if (compact) return <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} title={`${label} ${pct}%`} className="absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-muted"><div className={`h-full facelect-gradient transition-[width] duration-500 ${active ? 'motion-safe:animate-pulse' : ''}`} style={{ width: `${pct}%` }} /></div>;
  return (
    <div className="flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs" title={label}>
      <Icon className={`h-3.5 w-3.5 text-primary ${active ? 'motion-safe:animate-pulse' : ''}`} />
      <span className="font-medium">{label}</span>
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full facelect-gradient transition-all" style={{ width: `${pct}%` }} /></div>
      <span className="tabular-nums font-semibold">{pct}%</span>
    </div>
  );
}
