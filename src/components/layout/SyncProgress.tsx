import { useEffect, useRef, useState } from 'react';
import { CloudUpload, CheckCircle2, CloudOff } from 'lucide-react';
import { getSyncQueue } from '@/lib/offlineDatabase';
import { useOfflineSync } from '@/hooks/useOfflineSync';

/** Shows how much of the local queue has reached the server, as a percentage. */
export function SyncProgress() {
  const { online, syncing } = useOfflineSync();
  const [pending, setPending] = useState(0);
  const baseline = useRef(0);
  useEffect(() => {
    let alive = true;
    const read = () => getSyncQueue().then(q => { if (alive) setPending(q.length); }).catch(() => {});
    read();
    const t = window.setInterval(read, 3000);
    return () => { alive = false; window.clearInterval(t); };
  }, [syncing]);
  if (pending > baseline.current) baseline.current = pending;
  if (pending === 0) baseline.current = 0;
  const pct = baseline.current ? Math.round(((baseline.current - pending) / baseline.current) * 100) : 100;
  const label = pending === 0 ? 'Synchronisé' : online ? (syncing ? 'Synchronisation' : `${pending} en attente`) : `${pending} en attente (hors ligne)`;
  const Icon = pending === 0 ? CheckCircle2 : online ? CloudUpload : CloudOff;
  return (
    <div className="flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs" title={label}>
      <Icon className={`h-3.5 w-3.5 ${pending === 0 ? 'text-green-600' : 'text-primary'} ${syncing ? 'animate-pulse' : ''}`} />
      <span className="font-medium">{label}</span>
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full facelect-gradient transition-all" style={{ width: `${pct}%` }} /></div>
      <span className="tabular-nums font-semibold">{pct}%</span>
    </div>
  );
}
