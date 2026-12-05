import { useOfflineAuth } from '@/contexts/OfflineAuthContext';

/** All writers share the auth provider's delayed queue; indicators never start a second sync. */
export function useOfflineSync() {
  const { isOnline, isSyncing, syncData } = useOfflineAuth();
  return {
    online: isOnline,
    syncing: isSyncing,
    lastSync: null,
    syncPendingChanges: syncData,
    initialSync: syncData,
  };
}
