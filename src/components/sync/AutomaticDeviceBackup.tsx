import { useEffect } from 'react';
import { useOfflineAuth } from '@/contexts/OfflineAuthContext';
import { initializeDeviceFolder, saveDeviceFolder } from '@/lib/deviceFolder';

export function AutomaticDeviceBackup() {
  const { user } = useOfflineAuth();
  useEffect(() => {
    if (!user) return;
    const id = user.id;
    void initializeDeviceFolder(id);
    const save = () => { void saveDeviceFolder(id); };
    const timer = window.setInterval(save, 5_000);
    window.addEventListener('facelect-cache-updated', save);
    window.addEventListener('facelect-local-written', save);
    window.addEventListener('pagehide', save);
    return () => { window.clearInterval(timer); window.removeEventListener('facelect-cache-updated', save); window.removeEventListener('facelect-local-written', save); window.removeEventListener('pagehide', save); };
  }, [user?.id]);
  return null;
}