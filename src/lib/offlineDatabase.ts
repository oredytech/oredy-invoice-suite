import { openDB, IDBPDatabase } from 'idb';
import { Invoice, DocumentTemplate } from '@/types/invoice';
import type { Debt } from '@/hooks/useDebts';
import { creditSaleTotals, creditDebtAddition, type CreditAddition } from '@/lib/creditSale';
import { amountAdditionChanges, debtHistoryKey, mergeDebtHistory, type DebtHistoryRow } from '@/lib/debtHistory';
import type { LegalFieldConfig, LegalFieldKey } from '@/lib/legalInfo';

const DB_NAME = 'facelect-offline-db';
const DB_VERSION = 3;

let dbInstance: IDBPDatabase | null = null;

export interface OfflineProfile extends Partial<Record<LegalFieldKey, string | null>> {
  userId: string;
  companyName: string | null;
  companyEmail: string | null;
  companyPhone: string | null;
  companyWebsite: string | null;
  companyAddress?: string | null;
  companyCity?: string | null;
  companyCountry?: string | null;
  companyPostalCode?: string | null;
  sector?: string | null;
  primaryCurrency?: string | null;
  legalFieldsConfig?: LegalFieldConfig[] | null;
  updatedAt: number;
}

export interface SyncQueueItem {
  id: string;
  type: 'invoice' | 'template' | 'profile' | 'client' | 'product' | 'debt' | 'subscription' | 'contract' | 'subscription_service' | 'expense' | 'fixed_charge' | 'rental';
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
        const s = db.createObjectStore('invoices', { keyPath: 'id' });
        s.createIndex('by-user', 'userId');
        s.createIndex('by-date', 'createdAt');
      }
      if (!db.objectStoreNames.contains('templates')) {
        const s = db.createObjectStore('templates', { keyPath: 'id' });
        s.createIndex('by-user', 'userId');
      }
      if (!db.objectStoreNames.contains('profiles')) {
        db.createObjectStore('profiles', { keyPath: 'userId' });
      }
      if (!db.objectStoreNames.contains('syncQueue')) {
        const s = db.createObjectStore('syncQueue', { keyPath: 'id' });
        s.createIndex('by-timestamp', 'timestamp');
        s.createIndex('by-type', 'type');
      }
      if (!db.objectStoreNames.contains('metadata')) {
        db.createObjectStore('metadata', { keyPath: 'key' });
      }

      // New stores (v3)
      if (!db.objectStoreNames.contains('clients')) {
        const s = db.createObjectStore('clients', { keyPath: 'id' });
        s.createIndex('by-user', 'userId');
      }
      if (!db.objectStoreNames.contains('products')) {
        const s = db.createObjectStore('products', { keyPath: 'id' });
        s.createIndex('by-user', 'userId');
      }
      if (!db.objectStoreNames.contains('debts')) {
        const s = db.createObjectStore('debts', { keyPath: 'id' });
        s.createIndex('by-user', 'userId');
      }
      if (!db.objectStoreNames.contains('subscriptions')) {
        const s = db.createObjectStore('subscriptions', { keyPath: 'id' });
        s.createIndex('by-user', 'userId');
      }
      if (!db.objectStoreNames.contains('contracts')) {
        const s = db.createObjectStore('contracts', { keyPath: 'id' });
        s.createIndex('by-user', 'userId');
      }
      if (!db.objectStoreNames.contains('subscription_services')) {
        const s = db.createObjectStore('subscription_services', { keyPath: 'id' });
        s.createIndex('by-user', 'userId');
      }
    },
  });

  return dbInstance;
}

// ==================== GENERIC STORE OPERATIONS ====================

async function saveToStore(storeName: string, data: any): Promise<void> {
  const db = await getDB();
  await db.put(storeName, { ...data, localUpdatedAt: Date.now() });
  window.dispatchEvent(new Event('facelect-local-written'));
}

async function getAllFromStore(storeName: string, userId: string): Promise<any[]> {
  const db = await getDB();
  return db.getAllFromIndex(storeName, 'by-user', userId);
}

async function getFromStore(storeName: string, id: string): Promise<any | null> {
  const db = await getDB();
  return (await db.get(storeName, id)) || null;
}

async function deleteFromStore(storeName: string, id: string): Promise<void> {
  const db = await getDB();
  await db.delete(storeName, id);
  window.dispatchEvent(new Event('facelect-local-written'));
}

async function bulkSaveToStore(storeName: string, items: any[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction([storeName, 'syncQueue'], 'readwrite');
  const pending = await tx.objectStore('syncQueue').getAll();
  const type = storeName === 'subscription_services' ? 'subscription_service' : storeName.replace(/s$/, '');
  const store = tx.objectStore(storeName);
  for (const item of items) {
    const dirty = pending.some(q => q.type === type && q.data.userId === item.userId && q.data.id === item.id);
    const current = await store.get(item.id);
    if (!dirty && !current?.localUpdatedAt) await store.put({ ...item, syncedAt: Date.now() });
    else if (!dirty && current?.localUpdatedAt) {
      // A completed sync may update this record; never replace a newer local edit.
      if (new Date(item.updatedAt).getTime() >= new Date(current.updatedAt).getTime()) {
        await store.put({ ...item, syncedAt: Date.now() });
      }
    }
  }
  await tx.done;
}

// ==================== INVOICES ====================

export async function saveInvoiceOffline(invoice: Invoice): Promise<void> {
  await saveToStore('invoices', { ...invoice, syncedAt: null });
}

export async function getInvoicesOffline(userId: string): Promise<Invoice[]> {
  const all = await getAllFromStore('invoices', userId);
  return all.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function getInvoiceOffline(id: string): Promise<Invoice | null> {
  return getFromStore('invoices', id);
}

export async function deleteInvoiceOffline(id: string): Promise<void> {
  await deleteFromStore('invoices', id);
}

export async function bulkSaveInvoices(invoices: Invoice[]): Promise<void> {
  await bulkSaveToStore('invoices', invoices);
}

// ==================== TEMPLATES ====================

export async function saveTemplateOffline(template: DocumentTemplate): Promise<void> {
  await saveToStore('templates', { ...template, syncedAt: null });
}

export async function getTemplatesOffline(userId: string): Promise<DocumentTemplate[]> {
  const all = await getAllFromStore('templates', userId);
  return all.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function getTemplateOffline(id: string): Promise<DocumentTemplate | null> {
  return getFromStore('templates', id);
}

export async function deleteTemplateOffline(id: string): Promise<void> {
  await deleteFromStore('templates', id);
}

export async function bulkSaveTemplates(templates: DocumentTemplate[]): Promise<void> {
  await bulkSaveToStore('templates', templates);
}

// ==================== PROFILES ====================

export async function saveProfileOffline(profile: OfflineProfile): Promise<void> {
  const db = await getDB();
  await db.put('profiles', profile);
  window.dispatchEvent(new Event('facelect-local-written'));
}

export async function getProfileOffline(userId: string): Promise<OfflineProfile | null> {
  const db = await getDB();
  return (await db.get('profiles', userId)) || null;
}

// ==================== CLIENTS ====================

export async function saveClientOffline(client: any): Promise<void> {
  await saveToStore('clients', client);
}

export async function getClientsOffline(userId: string): Promise<any[]> {
  const all = await getAllFromStore('clients', userId);
  return all.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
}

export async function deleteClientOffline(id: string): Promise<void> {
  await deleteFromStore('clients', id);
}

export async function bulkSaveClients(clients: any[]): Promise<void> {
  await bulkSaveToStore('clients', clients);
}

// ==================== PRODUCTS ====================

export async function saveProductOffline(product: any): Promise<void> {
  await saveToStore('products', product);
}

export async function getProductsOffline(userId: string): Promise<any[]> {
  const all = await getAllFromStore('products', userId);
  return all.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
}

export async function deleteProductOffline(id: string): Promise<void> {
  await deleteFromStore('products', id);
}

export async function bulkSaveProducts(products: any[]): Promise<void> {
  await bulkSaveToStore('products', products);
}

// ==================== DEBTS ====================

export async function saveDebtOffline(debt: any): Promise<void> {
  await saveToStore('debts', debt);
}

/** Commit the debt, its history and its queued update together. */
export async function saveDebtWithHistoryOffline(debt: Debt, history: DebtHistoryRow): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['debts', 'metadata', 'syncQueue'], 'readwrite');
  const key = debtHistoryKey(debt.userId, debt.id);
  const cached = await tx.objectStore('metadata').get(key);
  await tx.objectStore('debts').put(debt);
  await tx.objectStore('metadata').put({ key, value: mergeDebtHistory(cached?.value || [], [history]), updatedAt: Date.now() });
  await tx.objectStore('syncQueue').put({ id: history.id, type: 'debt', action: 'update', data: { ...debt, historyEntry: history }, timestamp: Date.now(), retryCount: 0 });
  await tx.done;
}

export async function getDebtHistoryOffline(userId: string, debtId: string): Promise<DebtHistoryRow[]> {
  const cached: DebtHistoryRow[] = await getMetadata(debtHistoryKey(userId, debtId)) || [];
  // Include edits queued before history caching was introduced.
  const queued = (await getSyncQueue()).filter(q => q.type === 'debt' && q.data.userId === userId && q.data.id === debtId);
  const pending = queued.flatMap(q => q.data.historyEntry ? [{ ...q.data.historyEntry, debt_id: debtId, user_id: userId, created_at: q.data.historyEntry.created_at || q.data.updatedAt }] : []);
  return mergeDebtHistory(cached, pending);
}

export async function cacheDebtHistory(userId: string, debtId: string, rows: DebtHistoryRow[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('metadata', 'readwrite');
  const key = debtHistoryKey(userId, debtId);
  const cached = await tx.store.get(key);
  await tx.store.put({ key, value: mergeDebtHistory(rows, cached?.value || []), updatedAt: Date.now() });
  await tx.done;
}

/** Reserve stock and queue the credit in the same local transaction. */
export async function saveCreditDebtOffline(debt: Debt): Promise<void> {
  if (!debt.creditItem) throw new Error('Produit ou service requis');
  const db = await getDB();
  const tx = db.transaction(['products', 'debts', 'syncQueue'], 'readwrite');
  try {
    if (debt.creditItem.kind === 'product') {
      const product = await tx.objectStore('products').get(debt.creditItem.id);
      if (!product || product.userId !== debt.userId || !product.isActive) throw new Error('Produit indisponible');
      const { newStock } = creditSaleTotals(debt.creditItem, product.quantityInStock);
      await tx.objectStore('products').put({ ...product, quantityInStock: newStock, updatedAt: debt.updatedAt });
    } else creditSaleTotals(debt.creditItem);
    await tx.objectStore('debts').put(debt);
    await tx.objectStore('syncQueue').put({ id: crypto.randomUUID(), type: 'debt', action: 'create', data: debt, timestamp: Date.now(), retryCount: 0 });
    await tx.done;
  } catch (error) {
    tx.abort();
    await tx.done.catch(() => undefined);
    throw error;
  }
}

export async function getDebtsOffline(userId: string): Promise<any[]> {
  const all = await getAllFromStore('debts', userId);
  return all.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
}

/** Append a credit sale and reserve its stock atomically, without a separate product sync. */
export async function addCreditAmountOffline(debt: Debt, addition: CreditAddition): Promise<Debt> {
  const db = await getDB();
  const tx = db.transaction(['products', 'debts', 'syncQueue', 'metadata'], 'readwrite');
  try {
    const current: Debt = await tx.objectStore('debts').get(debt.id) || debt;
    if (current.userId !== debt.userId || current.direction === 'payable') throw new Error('Créance indisponible');
    const key = debtHistoryKey(debt.userId, debt.id);
    const cached = await tx.objectStore('metadata').get(key);
    if ((cached?.value || []).some((row: DebtHistoryRow) => row.id === addition.operationId)) { await tx.done; return current; }
    const product = addition.item.kind === 'product' ? await tx.objectStore('products').get(addition.item.id) : undefined;
    if (addition.item.kind === 'product' && (!product || product.userId !== debt.userId || !product.isActive)) throw new Error('Produit indisponible');
    const { newStock, ...patch } = creditDebtAddition(current, addition.item, addition.name, product?.quantityInStock);
    const updated = { ...current, ...patch, updatedAt: new Date().toISOString() };
    const history: DebtHistoryRow = { id: addition.operationId, debt_id: debt.id, user_id: debt.userId, action: 'updated', created_at: updated.updatedAt, changes: { ...amountAdditionChanges(current, updated, addition.description), productService: { from: current.productService || null, to: updated.productService }, catalogItem: { from: null, to: addition.item } } };
    await tx.objectStore('metadata').put({ key, value: mergeDebtHistory(cached?.value || [], [history]), updatedAt: Date.now() });
    if (product) await tx.objectStore('products').put({ ...product, quantityInStock: newStock, updatedAt: updated.updatedAt });
    await tx.objectStore('debts').put(updated);
    await tx.objectStore('syncQueue').put({ id: addition.operationId, type: 'debt', action: 'update', data: { ...updated, creditAddition: addition }, timestamp: Date.now(), retryCount: 0 });
    await tx.done;
    return updated;
  } catch (error) {
    tx.abort();
    await tx.done.catch(() => undefined);
    throw error;
  }
}

export async function deleteDebtOffline(id: string): Promise<void> {
  await deleteFromStore('debts', id);
}

export async function bulkSaveDebts(debts: any[]): Promise<void> {
  await bulkSaveToStore('debts', debts);
}

// ==================== SUBSCRIPTIONS ====================

export async function saveSubscriptionOffline(sub: any): Promise<void> {
  await saveToStore('subscriptions', sub);
}

export async function getSubscriptionsOffline(userId: string): Promise<any[]> {
  const all = await getAllFromStore('subscriptions', userId);
  return all.sort((a, b) => new Date(a.nextDueDate).getTime() - new Date(b.nextDueDate).getTime());
}

export async function deleteSubscriptionOffline(id: string): Promise<void> {
  await deleteFromStore('subscriptions', id);
}

export async function bulkSaveSubscriptions(subs: any[]): Promise<void> {
  await bulkSaveToStore('subscriptions', subs);
}

// ==================== CONTRACTS ====================

export async function saveContractOffline(contract: any): Promise<void> {
  await saveToStore('contracts', contract);
}

export async function getContractsOffline(userId: string): Promise<any[]> {
  const all = await getAllFromStore('contracts', userId);
  return all.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function deleteContractOffline(id: string): Promise<void> {
  await deleteFromStore('contracts', id);
}

export async function bulkSaveContracts(contracts: any[]): Promise<void> {
  await bulkSaveToStore('contracts', contracts);
}

// ==================== SUBSCRIPTION SERVICES ====================

export async function saveSubscriptionServiceOffline(service: any): Promise<void> {
  await saveToStore('subscription_services', service);
}

export async function getSubscriptionServicesOffline(userId: string): Promise<any[]> {
  const all = await getAllFromStore('subscription_services', userId);
  return all.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
}

export async function deleteSubscriptionServiceOffline(id: string): Promise<void> {
  await deleteFromStore('subscription_services', id);
}

export async function bulkSaveSubscriptionServices(services: any[]): Promise<void> {
  await bulkSaveToStore('subscription_services', services);
}

// ==================== SYNC QUEUE ====================

export async function addToSyncQueue(
  type: SyncQueueItem['type'],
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
  window.dispatchEvent(new Event('facelect-local-written'));
}

export async function saveRentalLocally(key: string, data: any, action: 'update' | 'delete') {
  const db = await getDB();
  const tx = db.transaction(['metadata', 'syncQueue'], 'readwrite');
  const metadata = tx.objectStore('metadata');
  const previous = await metadata.get(key);
  const rows = (previous?.value || []).filter((row: any) => row.id !== data.id);
  if (action !== 'delete') rows.push(data.row);
  await metadata.put({ key, value: rows, updatedAt: Date.now() });
  await tx.objectStore('syncQueue').put({ id: crypto.randomUUID(), type: 'rental', action, data, timestamp: Date.now(), retryCount: 0 });
  await tx.done;
}

export async function mergeRentalRemoteLocally(key: string, userId: string, table: string, rows: any[]) {
  const db = await getDB();
  const tx = db.transaction(['metadata', 'syncQueue'], 'readwrite');
  const merged = new Map(rows.map(row => [row.id, row]));
  for (const pending of await tx.objectStore('syncQueue').getAll()) {
    if (pending.type !== 'rental' || pending.data.userId !== userId || pending.data.table !== table) continue;
    if (pending.action === 'delete') merged.delete(pending.data.id);
    else merged.set(pending.data.id, pending.data.row);
  }
  await tx.objectStore('metadata').put({ key, value: [...merged.values()], updatedAt: Date.now() });
  await tx.done;
}

export async function getSyncQueue(): Promise<SyncQueueItem[]> {
  const db = await getDB();
  return db.getAllFromIndex('syncQueue', 'by-timestamp');
}

export async function removeSyncQueueItem(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('syncQueue', id);
  window.dispatchEvent(new Event('facelect-local-written'));
}

export async function updateSyncQueueItem(item: SyncQueueItem): Promise<void> {
  const db = await getDB();
  await db.put('syncQueue', item);
}

export async function clearSyncQueue(): Promise<void> {
  const db = await getDB();
  await db.clear('syncQueue');
}

export async function reconcileClientMerge(userId: string, keepId: string, duplicateId: string, keepName: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['clients', 'invoices', 'debts', 'subscriptions', 'contracts', 'syncQueue'], 'readwrite');
  const duplicate = await tx.objectStore('clients').get(duplicateId);
  for (const name of ['invoices', 'debts', 'subscriptions', 'contracts']) {
    const store = tx.objectStore(name);
    for (const row of await store.getAll()) {
      if (row.userId === userId && (row.clientId === duplicateId || (!row.clientId && duplicate && row.clientName?.toLowerCase() === duplicate.name.toLowerCase()))) {
        await store.put({ ...row, clientId: keepId, clientName: keepName });
      }
    }
  }
  await tx.objectStore('clients').delete(duplicateId);
  for (const item of await tx.objectStore('syncQueue').getAll()) {
    if (item.type === 'client' && item.data.id === duplicateId) await tx.objectStore('syncQueue').delete(item.id);
    else if (item.data.userId === userId && item.data.clientId === duplicateId) await tx.objectStore('syncQueue').put({ ...item, data: { ...item.data, clientId: keepId, clientName: keepName } });
  }
  await tx.done;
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

// ==================== DATA EXPORT/IMPORT ====================

export async function exportAllData(userId: string): Promise<{
  invoices: Invoice[];
  templates: DocumentTemplate[];
  profile: OfflineProfile | null;
  clients: any[];
  products: any[];
  debts: any[];
  subscriptions: any[];
  contracts: any[];
  subscriptionServices: any[];
  exportedAt: string;
}> {
  const [invoices, templates, profile, clients, products, debts, subscriptions, contracts, subscriptionServices] = await Promise.all([
    getInvoicesOffline(userId),
    getTemplatesOffline(userId),
    getProfileOffline(userId),
    getClientsOffline(userId),
    getProductsOffline(userId),
    getDebtsOffline(userId),
    getSubscriptionsOffline(userId),
    getContractsOffline(userId),
    getSubscriptionServicesOffline(userId),
  ]);

  return {
    invoices,
    templates,
    profile,
    clients,
    products,
    debts,
    subscriptions,
    contracts,
    subscriptionServices,
    exportedAt: new Date().toISOString(),
  };
}

export async function importAllData(
  userId: string,
  data: {
    invoices?: Invoice[];
    templates?: DocumentTemplate[];
    profile?: OfflineProfile | null;
    clients?: any[];
    products?: any[];
    debts?: any[];
    subscriptions?: any[];
    contracts?: any[];
    subscriptionServices?: any[];
  }
): Promise<void> {
  const db = await getDB();

  const importStore = async (storeName: string, items: any[] | undefined) => {
    if (!items?.length) return;
    const tx = db.transaction(storeName, 'readwrite');
    for (const item of items) {
      await tx.store.put({ ...item, userId });
    }
    await tx.done;
  };

  await Promise.all([
    importStore('invoices', data.invoices),
    importStore('templates', data.templates),
    importStore('clients', data.clients),
    importStore('products', data.products),
    importStore('debts', data.debts),
    importStore('subscriptions', data.subscriptions),
    importStore('contracts', data.contracts),
    importStore('subscription_services', data.subscriptionServices),
  ]);

  if (data.profile) {
    await saveProfileOffline({ ...data.profile, userId });
  }
}

// ==================== STORAGE STATS ====================

export async function getStorageStats(): Promise<{
  invoicesCount: number;
  templatesCount: number;
  clientsCount: number;
  productsCount: number;
  debtsCount: number;
  subscriptionsCount: number;
  contractsCount: number;
  syncQueueCount: number;
  estimatedSize: string;
}> {
  const db = await getDB();

  const [invoicesCount, templatesCount, clientsCount, productsCount, debtsCount, subscriptionsCount, contractsCount, syncQueueCount] = await Promise.all([
    db.count('invoices'),
    db.count('templates'),
    db.count('clients'),
    db.count('products'),
    db.count('debts'),
    db.count('subscriptions'),
    db.count('contracts'),
    db.count('syncQueue'),
  ]);

  let totalSize = 0;
  try {
    if ('storage' in navigator && 'estimate' in navigator.storage) {
      const estimate = await navigator.storage.estimate();
      totalSize = estimate.usage || 0;
    }
  } catch (e) { /* ignore */ }

  const formatSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return {
    invoicesCount,
    templatesCount,
    clientsCount,
    productsCount,
    debtsCount,
    subscriptionsCount,
    contractsCount,
    syncQueueCount,
    estimatedSize: formatSize(totalSize),
  };
}
