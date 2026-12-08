import { openDB } from 'idb';
import { exportAllData, getMetadata, getSyncQueue } from './offlineDatabase';

export const DEVICE_DIRECTORY = 'facelect_database';
export const SNAPSHOT_VERSION = 1;
const STORES = ['invoices', 'templates', 'clients', 'products', 'debts', 'subscriptions', 'contracts', 'subscription_services'] as const;
export type DeviceSnapshot = {
  version: 1; userId: string; savedAt: number;
  data: Awaited<ReturnType<typeof exportAllData>>;
  queue: Awaited<ReturnType<typeof getSyncQueue>>;
  metadata: { key: string; value: unknown; updatedAt: number }[];
  local: Record<string, string>;
  tenantRentals: Record<string, any>[];
};

export function isOwnedLocalKey(key: string, userId: string) {
  return key === `facelect_expenses_${userId}` || key === `facelect_fixed_charges_${userId}` ||
    key === `facelect_fixed_charges_pending_${userId}` || key === `usage-modes:${userId}` ||
    key.startsWith(`draft:${userId}:`) || key === `facelect:quick-tour:v1:${userId}`;
}
/** Export financial data, never cloud credentials or legacy merchant private keys. */
export function stripPrivateFields(value: unknown): any {
  if (Array.isArray(value)) return value.map(stripPrivateFields);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) => !/(password|passwordHash|access.?token|refresh.?token|merchant.?key|private.?key)$/i.test(key))
    .map(([key, entry]) => [key, stripPrivateFields(entry)]));
}
export async function collectDeviceSnapshot(userId: string): Promise<DeviceSnapshot> {
  await getMetadata(`snapshot:${userId}`);
  const db = await openDB('facelect-offline-db', 3);
  const tx = db.transaction([...STORES, 'profiles', 'syncQueue', 'metadata'], 'readonly');
  const collections = await Promise.all(STORES.map(store => tx.objectStore(store).index('by-user').getAll(userId)));
  const data = { invoices: collections[0], templates: collections[1], clients: collections[2], products: collections[3], debts: collections[4], subscriptions: collections[5], contracts: collections[6], subscriptionServices: collections[7], profile: (await tx.objectStore('profiles').get(userId)) || null, exportedAt: new Date().toISOString() };
  const metadata = (await tx.objectStore('metadata').getAll()).filter(row => typeof row.key === 'string' && row.key.includes(userId));
  const queue = (await tx.objectStore('syncQueue').getAll()).filter(row => row.data.userId === userId);
  await tx.done;
  const local: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !isOwnedLocalKey(key, userId)) continue;
    const value = localStorage.getItem(key);
    if (value !== null) local[key] = value;
  }
  const tenantDb = await openDB('facelect-tenant-rentals', 1, { upgrade(db) { db.createObjectStore('rentals', { keyPath: 'id' }); } });
  const tenantRentals = (await tenantDb.getAll('rentals')).filter(row => row.user_id === userId);
  tenantDb.close(); db.close();
  return stripPrivateFields({ version: SNAPSHOT_VERSION, userId, savedAt: Date.now(), data,
    queue, metadata, local, tenantRentals });
}
export function validateDeviceSnapshot(value: unknown, userId: string): DeviceSnapshot {
  if (!value || typeof value !== 'object') throw new Error('Sauvegarde invalide');
  const s = value as DeviceSnapshot;
  if (s.version !== 1 || s.userId !== userId || !s.data || !Array.isArray(s.queue) || !Array.isArray(s.metadata) || !Array.isArray(s.tenantRentals) || !s.local || !Number.isFinite(s.savedAt)) throw new Error('Sauvegarde incompatible avec ce compte');
  const groups = [s.data.invoices, s.data.templates, s.data.clients, s.data.products, s.data.debts, s.data.subscriptions, s.data.contracts, s.data.subscriptionServices];
  if (groups.some(rows => !Array.isArray(rows) || rows.some(row => row.userId !== userId || typeof row.id !== 'string'))) throw new Error('Données d’un autre compte');
  if (s.data.profile && s.data.profile.userId !== userId || s.queue.some(row => row.data.userId !== userId) || s.tenantRentals.some(row => row.user_id !== userId) || s.metadata.some(row => !row.key.includes(userId)) || Object.keys(s.local).some(key => !isOwnedLocalKey(key, userId))) throw new Error('Données d’un autre compte');
  return s;
}
/** Missing device records only; current edits win and a live queue is never resurrected. */
export async function restoreDeviceSnapshot(userId: string, value: unknown): Promise<void> {
  const snapshot = validateDeviceSnapshot(value, userId);
  // Ensure schema creation through the normal database entry point.
  await getMetadata(`snapshot:${userId}`);
  const db = await openDB('facelect-offline-db', 3);
  const tx = db.transaction([...STORES, 'profiles', 'syncQueue', 'metadata'], 'readwrite');
  const queue = tx.objectStore('syncQueue');
  let existingCount = 0;
  for (const store of STORES) existingCount += (await tx.objectStore(store).index('by-user').getAll(userId)).length;
  const liveProfile = await tx.objectStore('profiles').get(userId);
  const collections = [snapshot.data.invoices, snapshot.data.templates, snapshot.data.clients, snapshot.data.products, snapshot.data.debts, snapshot.data.subscriptions, snapshot.data.contracts, snapshot.data.subscriptionServices];
  const currentQueue = (await queue.getAll()).filter(row => row.data.userId === userId);
  if (existingCount > 0 || liveProfile || currentQueue.length > 0) { await tx.done; db.close(); return; }
  const deleted = new Set(currentQueue.filter(row => row.action === 'delete').map(row => row.data.id));
  for (let i = 0; i < STORES.length; i++) {
    const store = tx.objectStore(STORES[i]);
    for (const row of collections[i]) if (!deleted.has(row.id) && !await store.get(row.id)) await store.put(row);
  }
  if (!liveProfile && snapshot.data.profile) await tx.objectStore('profiles').put(snapshot.data.profile);
  for (const row of snapshot.metadata) if (!await tx.objectStore('metadata').get(row.key)) await tx.objectStore('metadata').put(row);
  if (existingCount === 0 && !liveProfile && currentQueue.length === 0) for (const row of snapshot.queue) if (!await queue.get(row.id)) await queue.put(row);
  await tx.done; db.close();
  for (const [key, item] of Object.entries(snapshot.local)) if (localStorage.getItem(key) === null) localStorage.setItem(key, item);
  const tenantDb = await openDB('facelect-tenant-rentals', 1, { upgrade(db) { db.createObjectStore('rentals', { keyPath: 'id' }); } });
  const tenantTx = tenantDb.transaction('rentals', 'readwrite');
  for (const row of snapshot.tenantRentals) if (!await tenantTx.store.get(row.id)) await tenantTx.store.put(row);
  await tenantTx.done; tenantDb.close();
}