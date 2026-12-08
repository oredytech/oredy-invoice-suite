import { openDB } from 'idb';
import { DEVICE_DIRECTORY, collectDeviceSnapshot, restoreDeviceSnapshot, validateDeviceSnapshot, type DeviceSnapshot } from './deviceSnapshot';

export type FolderStatus = { available: boolean; persisted: boolean; savedAt: number | null; error: string | null; busy: boolean };
let status: FolderStatus = { available: false, persisted: false, savedAt: null, error: null, busy: false };
const listeners = new Set<() => void>();
export const getFolderStatus = () => status;
export function subscribeFolderStatus(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
const publish = (patch: Partial<FolderStatus>) => { status = { ...status, ...patch }; listeners.forEach(fn => fn()); };
async function directory(userId: string, create = true) {
  if (!navigator.storage?.getDirectory) throw new Error('Dossier privé indisponible : les données restent dans le stockage local');
  const root = await navigator.storage.getDirectory();
  const parent = await root.getDirectoryHandle(DEVICE_DIRECTORY, { create });
  return parent.getDirectoryHandle(userId, { create });
}
async function readSnapshot(userId: string): Promise<DeviceSnapshot | null> {
  try {
    const folder = await directory(userId, false);
    let failure: unknown;
    for (const name of ['database.json', 'previous.json']) {
      try {
        const handle = await folder.getFileHandle(name);
        return validateDeviceSnapshot(JSON.parse(await (await handle.getFile()).text()), userId);
      } catch (error) { if (!(error instanceof DOMException && error.name === 'NotFoundError')) failure = error; }
    }
    if (failure) throw failure;
    return null;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotFoundError') return null;
    throw error;
  }
}
export function hasSnapshotData(snapshot: DeviceSnapshot) {
  return Boolean(snapshot.data.profile || snapshot.queue.length || [snapshot.data.invoices, snapshot.data.templates, snapshot.data.clients, snapshot.data.products, snapshot.data.debts, snapshot.data.subscriptions, snapshot.data.contracts, snapshot.data.subscriptionServices].some(rows => rows.length));
}
export async function restoreDeviceFolder(userId: string) {
  if (!navigator.storage?.getDirectory) return;
  const snapshot = await readSnapshot(userId);
  if (snapshot) { await restoreDeviceSnapshot(userId, snapshot); publish({ available: true, savedAt: snapshot.savedAt }); }
}
let writer: Promise<void> | null = null;
let lastContent = '';
let lastOwner = '';
export function saveDeviceFolder(userId: string, force = false): Promise<void> {
  if (writer) return writer.then(() => saveDeviceFolder(userId, force));
  writer = (async () => {
    publish({ busy: true });
    const snapshot = await collectDeviceSnapshot(userId);
    const comparable = JSON.stringify({ ...snapshot, savedAt: 0, data: { ...snapshot.data, exportedAt: '' } });
    if (!force && lastOwner === userId && lastContent === comparable) return;
    const folder = await directory(userId);
    const previous = await readSnapshot(userId).catch(() => null);
    // Browser/cache loss during pagehide is not a user-requested deletion.
    if (previous && hasSnapshotData(previous) && !hasSnapshotData(snapshot)) {
      publish({ available: true, savedAt: previous.savedAt, error: 'Le cache est vide ; la dernière sauvegarde est conservée.' });
      return;
    }
    if (previous) {
      const backup = await folder.getFileHandle('previous.json', { create: true });
      const old = await backup.createWritable(); await old.write(JSON.stringify(previous)); await old.close();
    }
    const file = await folder.getFileHandle('database.json', { create: true });
    const writable = await file.createWritable();
    try { await writable.write(JSON.stringify(snapshot)); await writable.close(); }
    catch (error) { await writable.abort().catch(() => {}); throw error; }
    lastContent = comparable; lastOwner = userId;
    const db = await openDB('facelect-device-folders', 1, { upgrade(db) { db.createObjectStore('handles'); } });
    const external: FileSystemDirectoryHandle | undefined = await db.get('handles', userId);
    db.close();
    if (external && await (external as FileSystemDirectoryHandle & { queryPermission: (o: { mode: string }) => Promise<string> }).queryPermission({ mode: 'readwrite' }) === 'granted') {
      const handle = await external.getFileHandle(`${userId}.json`, { create: true });
      const out = await handle.createWritable(); await out.write(JSON.stringify(snapshot)); await out.close();
    }
    publish({ available: true, savedAt: snapshot.savedAt, error: null });
  })().catch(error => { publish({ error: error instanceof Error ? error.message : 'Sauvegarde en dossier impossible' }); }).finally(() => { writer = null; publish({ busy: false }); });
  return writer;
}
export async function initializeDeviceFolder(userId: string) {
  // Chromium grants this silently; other browsers may prompt, so only inspect their grant.
  const persisted = navigator.storage?.persisted ? await navigator.storage.persisted().catch(() => false) : false;
  const granted = !persisted && 'showDirectoryPicker' in window && navigator.storage?.persist ? await navigator.storage.persist().catch(() => false) : persisted;
  publish({ persisted: granted, savedAt: null, error: null });
  await saveDeviceFolder(userId, true);
}
/** Called only from a user gesture, never an automatic permission prompt. */
export async function selectExternalDeviceFolder(userId: string) {
  const picker = (window as Window & { showDirectoryPicker?: (options: { mode: string }) => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker;
  if (!picker) throw new Error('Dossier visible indisponible sur ce navigateur');
  const selected = await picker({ mode: 'readwrite' });
  const folder = await selected.getDirectoryHandle(DEVICE_DIRECTORY, { create: true });
  const db = await openDB('facelect-device-folders', 1, { upgrade(db) { db.createObjectStore('handles'); } });
  await db.put('handles', folder, userId); db.close();
  await saveDeviceFolder(userId, true);
  return `${selected.name}/${DEVICE_DIRECTORY}`;
}