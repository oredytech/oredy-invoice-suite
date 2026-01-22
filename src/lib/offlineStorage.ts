import { openDB, IDBPDatabase } from 'idb';
import { Invoice, DocumentTemplate } from '@/types/invoice';

// Types for stored data
export type StoredInvoice = Invoice & { synced: boolean; pendingSync?: boolean };
export type StoredTemplate = DocumentTemplate & { synced: boolean; pendingSync?: boolean };

export interface SyncQueueItem {
  id: string;
  type: 'invoice' | 'template';
  action: 'create' | 'update' | 'delete';
  data: any;
  timestamp: number;
}

export interface UserSettings {
  userId: string;
  email: string;
  lastSync: number;
  offlineEnabled: boolean;
}

const DB_NAME = 'oredy-invoices';
const DB_VERSION = 1;

let dbInstance: IDBPDatabase | null = null;

export async function getDB(): Promise<IDBPDatabase> {
  if (dbInstance) return dbInstance;

  dbInstance = await openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      // Invoices store
      if (!db.objectStoreNames.contains('invoices')) {
        const invoiceStore = db.createObjectStore('invoices', { keyPath: 'id' });
        invoiceStore.createIndex('by-user', 'userId');
        invoiceStore.createIndex('by-synced', 'synced');
      }

      // Templates store
      if (!db.objectStoreNames.contains('templates')) {
        const templateStore = db.createObjectStore('templates', { keyPath: 'id' });
        templateStore.createIndex('by-user', 'userId');
      }

      // Sync queue
      if (!db.objectStoreNames.contains('syncQueue')) {
        db.createObjectStore('syncQueue', { keyPath: 'id' });
      }

      // User settings
      if (!db.objectStoreNames.contains('userSettings')) {
        db.createObjectStore('userSettings', { keyPath: 'userId' });
      }
    },
  });

  return dbInstance;
}

// Invoice operations
export async function saveInvoiceLocally(invoice: Invoice, synced = false): Promise<void> {
  const db = await getDB();
  await db.put('invoices', { ...invoice, synced, pendingSync: !synced });
}

export async function getLocalInvoices(userId: string): Promise<StoredInvoice[]> {
  const db = await getDB();
  const invoices = await db.getAllFromIndex('invoices', 'by-user', userId);
  return invoices as StoredInvoice[];
}

export async function getLocalInvoice(id: string): Promise<StoredInvoice | undefined> {
  const db = await getDB();
  return db.get('invoices', id) as Promise<StoredInvoice | undefined>;
}

export async function deleteLocalInvoice(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('invoices', id);
}

export async function getUnsyncedInvoices(): Promise<StoredInvoice[]> {
  const db = await getDB();
  const all = await db.getAll('invoices') as StoredInvoice[];
  return all.filter((inv) => !inv.synced);
}

export async function markInvoiceSynced(id: string): Promise<void> {
  const db = await getDB();
  const invoice = await db.get('invoices', id) as StoredInvoice | undefined;
  if (invoice) {
    await db.put('invoices', { ...invoice, synced: true, pendingSync: false });
  }
}

// Template operations
export async function saveTemplateLocally(template: DocumentTemplate, synced = false): Promise<void> {
  const db = await getDB();
  await db.put('templates', { ...template, synced, pendingSync: !synced });
}

export async function getLocalTemplates(userId: string): Promise<StoredTemplate[]> {
  const db = await getDB();
  return db.getAllFromIndex('templates', 'by-user', userId) as Promise<StoredTemplate[]>;
}

export async function deleteLocalTemplate(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('templates', id);
}

// Sync queue
export async function addToSyncQueue(
  type: 'invoice' | 'template',
  action: 'create' | 'update' | 'delete',
  data: any
): Promise<void> {
  const db = await getDB();
  await db.put('syncQueue', {
    id: crypto.randomUUID(),
    type,
    action,
    data,
    timestamp: Date.now(),
  });
}

export async function getSyncQueue(): Promise<SyncQueueItem[]> {
  const db = await getDB();
  return db.getAll('syncQueue') as Promise<SyncQueueItem[]>;
}

export async function clearSyncQueue(): Promise<void> {
  const db = await getDB();
  await db.clear('syncQueue');
}

export async function removeSyncQueueItem(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('syncQueue', id);
}

// User settings
export async function saveUserSettings(settings: UserSettings): Promise<void> {
  const db = await getDB();
  await db.put('userSettings', settings);
}

export async function getUserSettings(userId: string): Promise<UserSettings | undefined> {
  const db = await getDB();
  return db.get('userSettings', userId) as Promise<UserSettings | undefined>;
}

// Check online status
export function isOnline(): boolean {
  return navigator.onLine;
}

// Bulk sync local data from cloud
export async function syncFromCloud(
  userId: string,
  cloudInvoices: Invoice[],
  cloudTemplates: DocumentTemplate[]
): Promise<void> {
  const db = await getDB();

  // Sync invoices
  for (const invoice of cloudInvoices) {
    const local = await db.get('invoices', invoice.id) as StoredInvoice | undefined;
    if (!local || !local.pendingSync) {
      await db.put('invoices', { ...invoice, synced: true, pendingSync: false });
    }
  }

  // Sync templates
  for (const template of cloudTemplates) {
    const local = await db.get('templates', template.id) as StoredTemplate | undefined;
    if (!local || !local.pendingSync) {
      await db.put('templates', { ...template, synced: true, pendingSync: false });
    }
  }

  // Update last sync
  await db.put('userSettings', {
    userId,
    email: '',
    lastSync: Date.now(),
    offlineEnabled: true,
  });
}
