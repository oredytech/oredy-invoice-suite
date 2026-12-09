import { openDB } from 'idb';
import { DEVICE_DIRECTORY, collectDeviceSnapshot, restoreDeviceSnapshot, validateDeviceSnapshot, type DeviceSnapshot } from './deviceSnapshot';

export type FolderStatus = { available: boolean; persisted: boolean; savedAt: number | null; error: string | null; busy: boolean; externalName: string | null; externalSavedAt: number | null; externalPermission: 'granted' | 'prompt' | 'denied' | null; externalError: string | null };
let status: FolderStatus = { available: false, persisted: false, savedAt: null, error: null, busy: false, externalName: null, externalSavedAt: null, externalPermission: null, externalError: null };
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
let externalContent = '';
let externalOwner = '';
type AuthorizedFolder = FileSystemDirectoryHandle & {
  queryPermission(options: { mode: 'readwrite' }): Promise<'granted' | 'prompt' | 'denied'>;
  requestPermission(options: { mode: 'readwrite' }): Promise<'granted' | 'prompt' | 'denied'>;
};
async function externalFolder(userId: string): Promise<AuthorizedFolder | undefined> {
  const db = await openDB('facelect-device-folders', 1, { upgrade(db) { db.createObjectStore('handles'); } });
  try { return await db.get('handles', userId); } finally { db.close(); }
}
async function saveExternalFolder(userId: string, snapshot: DeviceSnapshot, comparable: string, force: boolean) {
  try {
    const external = await externalFolder(userId);
    if (!external) return;
    const permission = await external.queryPermission({ mode: 'readwrite' });
    publish({ externalName: external.name, externalPermission: permission });
    if (permission !== 'granted') {
      publish({ externalError: 'Autorisez à nouveau le dossier visible pour reprendre la copie automatique.' });
      return;
    }
    if (!force && externalOwner === userId && externalContent === comparable) return;
    const handle = await external.getFileHandle(`${userId}.json`, { create: true });
    const out = await handle.createWritable();
    try { await out.write(JSON.stringify(snapshot)); await out.close(); }
    catch (error) { await out.abort().catch(() => {}); throw error; }
    externalOwner = userId; externalContent = comparable;
    publish({ externalSavedAt: snapshot.savedAt, externalError: null });
  } catch {
    publish({ externalError: 'Copie visible impossible. Vérifiez que le dossier est accessible ; le dossier privé reste actif.' });
  }
}
export function saveDeviceFolder(userId: string, force = false): Promise<void> {
  if (writer) return writer.then(() => saveDeviceFolder(userId, force));
  writer = (async () => {
    publish({ busy: true });
    const snapshot = await collectDeviceSnapshot(userId);
    const comparable = JSON.stringify({ ...snapshot, savedAt: 0, data: { ...snapshot.data, exportedAt: '' } });
    if (!force && lastOwner === userId && lastContent === comparable) {
      await saveExternalFolder(userId, snapshot, comparable, force);
      return;
    }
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
    publish({ available: true, savedAt: snapshot.savedAt, error: null });
    await saveExternalFolder(userId, snapshot, comparable, force);
  })().catch(error => { publish({ error: error instanceof Error ? error.message : 'Sauvegarde en dossier impossible' }); }).finally(() => { writer = null; publish({ busy: false }); });
  return writer;
}
export async function initializeDeviceFolder(userId: string) {
  // Chromium grants this silently; other browsers may prompt, so only inspect their grant.
  const persisted = navigator.storage?.persisted ? await navigator.storage.persisted().catch(() => false) : false;
  const granted = !persisted && 'showDirectoryPicker' in window && navigator.storage?.persist ? await navigator.storage.persist().catch(() => false) : persisted;
  publish({ persisted: granted, savedAt: null, error: null, externalName: null, externalSavedAt: null, externalPermission: null, externalError: null });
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
  if (status.externalError) throw new Error(status.externalError);
  return `${selected.name}/${DEVICE_DIRECTORY}`;
}
/** Renew only on an explicit click, never from the automatic backup loop. */
export async function authorizeExternalDeviceFolder(userId: string) {
  const folder = await externalFolder(userId);
  if (!folder) throw new Error('Choisissez un dossier visible.');
  const permission = await folder.requestPermission({ mode: 'readwrite' });
  publish({ externalPermission: permission });
  if (permission !== 'granted') throw new Error('Autorisation du dossier non accordée.');
  await saveDeviceFolder(userId, true);
  if (status.externalError) throw new Error(status.externalError);
}