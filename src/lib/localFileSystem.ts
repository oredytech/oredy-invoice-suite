import { openDB, IDBPDatabase } from 'idb';

const LOCAL_FS_DB = 'facelect-local-fs';
const LOCAL_FS_VERSION = 1;

export interface LocalFileEntry {
  id: string;
  fileName: string;
  data: Blob;
  mimeType: string;
  createdAt: number;
  invoiceId?: string;
}

export interface LocalFSSettings {
  enabled: boolean;
  lastExportDate?: number;
  totalFiles: number;
}

let fsDbInstance: IDBPDatabase | null = null;

async function getLocalFSDB(): Promise<IDBPDatabase> {
  if (fsDbInstance) return fsDbInstance;

  fsDbInstance = await openDB(LOCAL_FS_DB, LOCAL_FS_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('files')) {
        const store = db.createObjectStore('files', { keyPath: 'id' });
        store.createIndex('by-invoice', 'invoiceId');
        store.createIndex('by-date', 'createdAt');
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'key' });
      }
    },
  });

  return fsDbInstance;
}

// Save PDF to local IndexedDB storage
export async function savePDFLocally(
  pdfBlob: Blob,
  fileName: string,
  invoiceId?: string
): Promise<string> {
  const db = await getLocalFSDB();
  const id = crypto.randomUUID();

  const entry: LocalFileEntry = {
    id,
    fileName,
    data: pdfBlob,
    mimeType: 'application/pdf',
    createdAt: Date.now(),
    invoiceId,
  };

  await db.put('files', entry);

  // Update file count
  const settings = await getLocalFSSettings();
  await db.put('settings', {
    key: 'settings',
    ...settings,
    totalFiles: settings.totalFiles + 1,
  });

  return id;
}

// Get all locally stored files
export async function getLocalFiles(): Promise<LocalFileEntry[]> {
  const db = await getLocalFSDB();
  return db.getAll('files');
}

// Get a specific file by ID
export async function getLocalFile(id: string): Promise<LocalFileEntry | undefined> {
  const db = await getLocalFSDB();
  return db.get('files', id);
}

// Get files for a specific invoice
export async function getLocalFilesForInvoice(invoiceId: string): Promise<LocalFileEntry[]> {
  const db = await getLocalFSDB();
  return db.getAllFromIndex('files', 'by-invoice', invoiceId);
}

// Delete a local file
export async function deleteLocalFile(id: string): Promise<void> {
  const db = await getLocalFSDB();
  await db.delete('files', id);

  // Update file count
  const settings = await getLocalFSSettings();
  await db.put('settings', {
    key: 'settings',
    ...settings,
    totalFiles: Math.max(0, settings.totalFiles - 1),
  });
}

// Get local storage settings
export async function getLocalFSSettings(): Promise<LocalFSSettings> {
  const db = await getLocalFSDB();
  const settings = await db.get('settings', 'settings');
  return settings || { enabled: true, totalFiles: 0 };
}

// Update local storage settings
export async function updateLocalFSSettings(settings: Partial<LocalFSSettings>): Promise<void> {
  const db = await getLocalFSDB();
  const current = await getLocalFSSettings();
  await db.put('settings', {
    key: 'settings',
    ...current,
    ...settings,
  });
}

// Download file from IndexedDB as a browser download
export function downloadLocalFile(entry: LocalFileEntry): void {
  const url = URL.createObjectURL(entry.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = entry.fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Export all files to user's device (using File System Access API if available)
export async function exportAllFilesToDevice(): Promise<boolean> {
  const files = await getLocalFiles();
  
  if (files.length === 0) {
    return false;
  }

  // Check for File System Access API support
  if ('showDirectoryPicker' in window) {
    try {
      const dirHandle = await (window as any).showDirectoryPicker({
        mode: 'readwrite',
      });

      for (const file of files) {
        const fileHandle = await dirHandle.getFileHandle(file.fileName, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(file.data);
        await writable.close();
      }

      // Update export date
      await updateLocalFSSettings({ lastExportDate: Date.now() });
      return true;
    } catch (error) {
      console.error('Error exporting files:', error);
      return false;
    }
  } else {
    // Fallback: download files one by one
    for (const file of files) {
      downloadLocalFile(file);
      // Small delay between downloads
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    await updateLocalFSSettings({ lastExportDate: Date.now() });
    return true;
  }
}

// Get storage usage estimate
export async function getStorageUsage(): Promise<{ used: number; total: number }> {
  if ('storage' in navigator && 'estimate' in navigator.storage) {
    const estimate = await navigator.storage.estimate();
    return {
      used: estimate.usage || 0,
      total: estimate.quota || 0,
    };
  }
  return { used: 0, total: 0 };
}

// Clear all local files
export async function clearAllLocalFiles(): Promise<void> {
  const db = await getLocalFSDB();
  await db.clear('files');
  await updateLocalFSSettings({ totalFiles: 0 });
}
