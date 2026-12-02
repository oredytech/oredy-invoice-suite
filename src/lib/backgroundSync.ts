import { getSyncQueue, removeSyncQueueItem } from '@/lib/offlineDatabase';
import { syncOfflineQueueItem } from '@/lib/cloudSync';

export const BACKGROUND_SYNC_DELAY = 2 * 60 * 1000;
let running: Promise<void> | null = null;

/** One writer per tab; failed records and their dependent operations stay queued. */
export function flushLocalChanges(userId: string, force = false): Promise<void> {
  if (running) return running;
  running = (async () => {
    const queue = await getSyncQueue();
    const blocked = new Set<string>();
    for (const item of queue) {
      if (!navigator.onLine) break;
      if (item.data.userId !== userId) continue;
      const key = item.data.id || userId;
      if (blocked.has(key)) continue;
      if (!force && Date.now() - item.timestamp < BACKGROUND_SYNC_DELAY) {
        blocked.add(key);
        continue;
      }
      try {
        await syncOfflineQueueItem(item, userId);
        await removeSyncQueueItem(item.id);
      } catch (error) {
        blocked.add(key);
        console.warn('Background sync retained an unsent operation', item.type);
      }
    }
  })().finally(() => { running = null; });
  return running;
}