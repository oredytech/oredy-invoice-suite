import { openDB, IDBPDatabase } from 'idb';
import { Invoice, DocumentTemplate, InvoiceItem } from '@/types/invoice';

const DB_NAME = 'facelect-offline-db';
const DB_VERSION = 2;

let dbInstance: IDBPDatabase | null = null;

export interface OfflineProfile {
  userId: string;
  companyName: string | null;
  companyEmail: string | null;
  companyPhone: string | null;
  companyWebsite: string | null;
  updatedAt: number;
}

export interface SyncQueueItem {
  id: string;
  type: 'invoice' | 'template' | 'profile';
  action: 'create' | 'update' | 'delete';
  data: any;
  timestamp: number;
  retryCount: number;
}

async function getDB(): Promise<IDBPDatabase> {
  if (dbInstance) return dbInstance;

  dbInstance = await openDB(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion) {
      // Invoices store
      if (!db.objectStoreNames.contains('invoices')) {
        const invoicesStore = db.createObjectStore('invoices', { keyPath: 'id' });
        invoicesStore.createIndex('by-user', 'userId');
        invoicesStore.createIndex('by-date', 'createdAt');
      }

      // Templates store
      if (!db.objectStoreNames.contains('templates')) {
        const templatesStore = db.createObjectStore('templates', { keyPath: 'id' });
        templatesStore.createIndex('by-user', 'userId');
      }

      // Profiles store
      if (!db.objectStoreNames.contains('profiles')) {
        db.createObjectStore('profiles', { keyPath: 'userId' });
      }

      // Sync queue store
      if (!db.objectStoreNames.contains('syncQueue')) {
        const syncStore = db.createObjectStore('syncQueue', { keyPath: 'id' });
        syncStore.createIndex('by-timestamp', 'timestamp');
        syncStore.createIndex('by-type', 'type');
      }

      // Metadata store for sync status
      if (!db.objectStoreNames.contains('metadata')) {
        db.createObjectStore('metadata', { keyPath: 'key' });
      }
    },
  });

  return dbInstance;
}

// ==================== INVOICES ====================

export async function saveInvoiceOffline(invoice: Invoice): Promise<void> {
  const db = await getDB();
  await db.put('invoices', {
    ...invoice,
    syncedAt: null,
    localUpdatedAt: Date.now(),
  });
}

export async function getInvoicesOffline(userId: string): Promise<Invoice[]> {
  const db = await getDB();
  const all = await db.getAllFromIndex('invoices', 'by-user', userId);
  return all.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function getInvoiceOffline(id: string): Promise<Invoice | null> {
  const db = await getDB();
  const invoice = await db.get('invoices', id);
  return invoice || null;
}

export async function deleteInvoiceOffline(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('invoices', id);
}

// ==================== TEMPLATES ====================

export async function saveTemplateOffline(template: DocumentTemplate): Promise<void> {
  const db = await getDB();
  await db.put('templates', {
    ...template,
    syncedAt: null,
    localUpdatedAt: Date.now(),
  });
}

export async function getTemplatesOffline(userId: string): Promise<DocumentTemplate[]> {
  const db = await getDB();
  const all = await db.getAllFromIndex('templates', 'by-user', userId);
  return all.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function getTemplateOffline(id: string): Promise<DocumentTemplate | null> {
  const db = await getDB();
  const template = await db.get('templates', id);
  return template || null;
}

export async function deleteTemplateOffline(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('templates', id);
}

// ==================== PROFILES ====================

export async function saveProfileOffline(profile: OfflineProfile): Promise<void> {
  const db = await getDB();
  await db.put('profiles', profile);
}

export async function getProfileOffline(userId: string): Promise<OfflineProfile | null> {
  const db = await getDB();
  const profile = await db.get('profiles', userId);
  return profile || null;
}

// ==================== SYNC QUEUE ====================

export async function addToSyncQueue(
  type: 'invoice' | 'template' | 'profile',
  action: 'create' | 'update' | 'delete',
  data: any
): Promise<void> {
  const db = await getDB();
  const item: SyncQueueItem = {
    id: crypto.randomUUID(),
    type,
    action,
    data,
    timestamp: Date.now(),
    retryCount: 0,
  };
  await db.put('syncQueue', item);
}

export async function getSyncQueue(): Promise<SyncQueueItem[]> {
  const db = await getDB();
  return db.getAllFromIndex('syncQueue', 'by-timestamp');
}

export async function removeSyncQueueItem(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('syncQueue', id);
}

export async function updateSyncQueueItem(item: SyncQueueItem): Promise<void> {
  const db = await getDB();
  await db.put('syncQueue', item);
}

export async function clearSyncQueue(): Promise<void> {
  const db = await getDB();
  await db.clear('syncQueue');
}

export async function getSyncQueueCount(): Promise<number> {
  const db = await getDB();
  return db.count('syncQueue');
}

// ==================== METADATA ====================

export async function setMetadata(key: string, value: any): Promise<void> {
  const db = await getDB();
  await db.put('metadata', { key, value, updatedAt: Date.now() });
}

export async function getMetadata(key: string): Promise<any> {
  const db = await getDB();
  const data = await db.get('metadata', key);
  return data?.value;
}

// ==================== BULK OPERATIONS ====================

export async function bulkSaveInvoices(invoices: Invoice[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('invoices', 'readwrite');
  await Promise.all([
    ...invoices.map((inv) => tx.store.put({ ...inv, syncedAt: Date.now() })),
    tx.done,
  ]);
}

export async function bulkSaveTemplates(templates: DocumentTemplate[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('templates', 'readwrite');
  await Promise.all([
    ...templates.map((t) => tx.store.put({ ...t, syncedAt: Date.now() })),
    tx.done,
  ]);
}

// ==================== DATA EXPORT/IMPORT ====================

export async function exportAllData(userId: string): Promise<{
  invoices: Invoice[];
  templates: DocumentTemplate[];
  profile: OfflineProfile | null;
  exportedAt: string;
}> {
  const [invoices, templates, profile] = await Promise.all([
    getInvoicesOffline(userId),
    getTemplatesOffline(userId),
    getProfileOffline(userId),
  ]);

  return {
    invoices,
    templates,
    profile,
    exportedAt: new Date().toISOString(),
  };
}

export async function importAllData(
  userId: string,
  data: {
    invoices?: Invoice[];
    templates?: DocumentTemplate[];
    profile?: OfflineProfile | null;
  }
): Promise<void> {
  const db = await getDB();

  if (data.invoices?.length) {
    const tx = db.transaction('invoices', 'readwrite');
    for (const inv of data.invoices) {
      await tx.store.put({ ...inv, userId });
    }
    await tx.done;
  }

  if (data.templates?.length) {
    const tx = db.transaction('templates', 'readwrite');
    for (const t of data.templates) {
      await tx.store.put({ ...t, userId });
    }
    await tx.done;
  }

  if (data.profile) {
    await saveProfileOffline({ ...data.profile, userId });
  }
}

// ==================== STORAGE STATS ====================

export async function getStorageStats(): Promise<{
  invoicesCount: number;
  templatesCount: number;
  syncQueueCount: number;
  estimatedSize: string;
}> {
  const db = await getDB();
  
  const [invoicesCount, templatesCount, syncQueueCount] = await Promise.all([
    db.count('invoices'),
    db.count('templates'),
    db.count('syncQueue'),
  ]);

  // Estimate size
  let totalSize = 0;
  try {
    if ('storage' in navigator && 'estimate' in navigator.storage) {
      const estimate = await navigator.storage.estimate();
      totalSize = estimate.usage || 0;
    }
  } catch (e) {
    console.log('Storage estimate not available');
  }

  const formatSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return {
    invoicesCount,
    templatesCount,
    syncQueueCount,
    estimatedSize: formatSize(totalSize),
  };
}