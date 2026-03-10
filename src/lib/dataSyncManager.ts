import { openDB, IDBPDatabase } from 'idb';
import { Invoice, DocumentTemplate } from '@/types/invoice';

const SYNC_DB_NAME = 'facelect-sync-data';
const SYNC_DB_VERSION = 1;

export interface SyncData {
  userId: string;
  invoices: Invoice[];
  templates: DocumentTemplate[];
  profile: ProfileData | null;
  lastModified: number;
  syncedAt: number | null;
}

export interface ProfileData {
  companyName: string;
  companyEmail: string;
  companyPhone: string;
  companyWebsite: string;
}

export interface PendingSync {
  id: string;
  type: 'invoice' | 'template' | 'profile';
  action: 'create' | 'update' | 'delete';
  data: any;
  timestamp: number;
}

let syncDbInstance: IDBPDatabase | null = null;

async function getSyncDB(): Promise<IDBPDatabase> {
  if (syncDbInstance) return syncDbInstance;

  syncDbInstance = await openDB(SYNC_DB_NAME, SYNC_DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('userData')) {
        db.createObjectStore('userData', { keyPath: 'userId' });
      }
      if (!db.objectStoreNames.contains('pendingSync')) {
        const pendingStore = db.createObjectStore('pendingSync', { keyPath: 'id' });
        pendingStore.createIndex('by-timestamp', 'timestamp');
      }
      if (!db.objectStoreNames.contains('syncSettings')) {
        db.createObjectStore('syncSettings', { keyPath: 'key' });
      }
    },
  });

  return syncDbInstance;
}

// Save all user data locally
export async function saveUserDataLocally(userId: string, data: Partial<SyncData>): Promise<void> {
  const db = await getSyncDB();
  const existing = (await db.get('userData', userId)) as SyncData | undefined;

  const updated: SyncData = {
    userId,
    invoices: data.invoices ?? existing?.invoices ?? [],
    templates: data.templates ?? existing?.templates ?? [],
    profile: data.profile ?? existing?.profile ?? null,
    lastModified: Date.now(),
    syncedAt: existing?.syncedAt ?? null,
  };

  await db.put('userData', updated);
}

// Get all user data from local storage
export async function getLocalUserData(userId: string): Promise<SyncData | null> {
  const db = await getSyncDB();
  return (await db.get('userData', userId)) as SyncData | null;
}

// Add item to pending sync queue
export async function addToPendingSync(
  type: 'invoice' | 'template' | 'profile',
  action: 'create' | 'update' | 'delete',
  data: any
): Promise<void> {
  const db = await getSyncDB();
  const pending: PendingSync = {
    id: crypto.randomUUID(),
    type,
    action,
    data,
    timestamp: Date.now(),
  };
  await db.put('pendingSync', pending);
}

// Get all pending sync items
export async function getPendingSyncItems(): Promise<PendingSync[]> {
  const db = await getSyncDB();
  return db.getAllFromIndex('pendingSync', 'by-timestamp');
}

// Remove pending sync item
export async function removePendingSyncItem(id: string): Promise<void> {
  const db = await getSyncDB();
  await db.delete('pendingSync', id);
}

// Clear all pending sync items
export async function clearPendingSync(): Promise<void> {
  const db = await getSyncDB();
  await db.clear('pendingSync');
}

// Mark data as synced
export async function markDataAsSynced(userId: string): Promise<void> {
  const db = await getSyncDB();
  const data = (await db.get('userData', userId)) as SyncData | undefined;
  if (data) {
    data.syncedAt = Date.now();
    await db.put('userData', data);
  }
}

// Get sync status
export async function getSyncStatus(userId: string): Promise<{
  pendingCount: number;
  lastSyncedAt: number | null;
  lastModified: number | null;
}> {
  const db = await getSyncDB();
  const pending = await db.getAll('pendingSync');
  const userData = (await db.get('userData', userId)) as SyncData | undefined;

  return {
    pendingCount: pending.length,
    lastSyncedAt: userData?.syncedAt ?? null,
    lastModified: userData?.lastModified ?? null,
  };
}

// Export all data to JSON
export function exportDataToJSON(data: SyncData): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      version: '2.0',
      data: {
        userId: data.userId,
        profile: data.profile,
        invoices: data.invoices,
        templates: data.templates,
      },
    },
    null,
    2
  );
}

// Import data from JSON
export async function importDataFromJSON(userId: string, jsonString: string): Promise<void> {
  try {
    const parsed = JSON.parse(jsonString);
    if (!parsed.data) {
      throw new Error('Format de données invalide');
    }

    await saveUserDataLocally(userId, {
      profile: parsed.data.profile,
      invoices: parsed.data.invoices || [],
      templates: parsed.data.templates || [],
    });
  } catch (error) {
    throw new Error('Erreur lors de l\'importation des données');
  }
}

// Check if we need to sync
export async function needsSync(userId: string): Promise<boolean> {
  const status = await getSyncStatus(userId);
  return status.pendingCount > 0 || 
    (status.lastModified !== null && 
     (status.lastSyncedAt === null || status.lastModified > status.lastSyncedAt));
}

// Save single invoice locally
export async function saveInvoiceToLocal(userId: string, invoice: Invoice): Promise<void> {
  const db = await getSyncDB();
  const userData = (await db.get('userData', userId)) as SyncData | undefined;
  
  const invoices = userData?.invoices || [];
  const existingIndex = invoices.findIndex(inv => inv.id === invoice.id);
  
  if (existingIndex >= 0) {
    invoices[existingIndex] = invoice;
  } else {
    invoices.push(invoice);
  }

  await saveUserDataLocally(userId, { ...userData, invoices });
  await addToPendingSync('invoice', existingIndex >= 0 ? 'update' : 'create', invoice);
}

// Delete invoice from local
export async function deleteInvoiceFromLocal(userId: string, invoiceId: string): Promise<void> {
  const db = await getSyncDB();
  const userData = (await db.get('userData', userId)) as SyncData | undefined;
  
  if (userData) {
    const invoices = userData.invoices.filter(inv => inv.id !== invoiceId);
    await saveUserDataLocally(userId, { ...userData, invoices });
    await addToPendingSync('invoice', 'delete', { id: invoiceId });
  }
}

// Save single template locally
export async function saveTemplateToLocal(userId: string, template: DocumentTemplate): Promise<void> {
  const db = await getSyncDB();
  const userData = (await db.get('userData', userId)) as SyncData | undefined;
  
  const templates = userData?.templates || [];
  const existingIndex = templates.findIndex(t => t.id === template.id);
  
  if (existingIndex >= 0) {
    templates[existingIndex] = template;
  } else {
    templates.push(template);
  }

  await saveUserDataLocally(userId, { ...userData, templates });
  await addToPendingSync('template', existingIndex >= 0 ? 'update' : 'create', template);
}

// Save profile locally
export async function saveProfileToLocal(userId: string, profile: ProfileData): Promise<void> {
  const db = await getSyncDB();
  const userData = (await db.get('userData', userId)) as SyncData | undefined;
  
  await saveUserDataLocally(userId, { ...userData, profile });
  await addToPendingSync('profile', 'update', { userId, ...profile });
}
