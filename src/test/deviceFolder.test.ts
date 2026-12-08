import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { openDB } from 'idb';
import { collectDeviceSnapshot, restoreDeviceSnapshot, validateDeviceSnapshot, stripPrivateFields, DEVICE_DIRECTORY } from '@/lib/deviceSnapshot';
import { saveClientOffline, getClientsOffline, getMetadata, addToSyncQueue, getSyncQueue } from '@/lib/offlineDatabase';
import { hasSnapshotData } from '@/lib/deviceFolder';

const userId = 'device-test';
beforeEach(async () => {
  localStorage.clear();
  await getMetadata('init');
  const db = await openDB('facelect-offline-db', 3);
  for (const name of db.objectStoreNames) await db.clear(name);
  db.close();
});
describe('permanent device folder', () => {
  it('recognizes accidental empty cache loss without treating a normal deletion as loss', async () => {
    const empty = await collectDeviceSnapshot(userId);
    expect(hasSnapshotData(empty)).toBe(false);
    expect(hasSnapshotData({ ...empty, data: { ...empty.data, profile: { userId, companyName: null, companyEmail: null, companyPhone: null, companyWebsite: null, updatedAt: 1 } } })).toBe(true);
  });
  it('uses the requested facelect_database directory', () => expect(DEVICE_DIRECTORY).toBe('facelect_database'));
  it('restores an old JSON without expiry, including its stable unsent operation', async () => {
    await saveClientOffline({ id: 'client-1', userId, name: 'Client offline', createdAt: '2020-01-01' });
    await addToSyncQueue('client', 'create', { id: 'client-1', userId, name: 'Client offline' });
    const snapshot = await collectDeviceSnapshot(userId);
    snapshot.savedAt = new Date('2020-01-01').getTime();
    const db = await openDB('facelect-offline-db', 3); await db.clear('clients'); await db.clear('syncQueue'); db.close();
    await restoreDeviceSnapshot(userId, JSON.parse(JSON.stringify(snapshot)));
    expect((await getClientsOffline(userId))[0].name).toBe('Client offline');
    expect((await getSyncQueue())[0].id).toBe(snapshot.queue[0].id);
  });
  it('does not overwrite a current edit or resurrect an acknowledged queue', async () => {
    await saveClientOffline({ id: 'client-1', userId, name: 'Old' });
    await addToSyncQueue('client', 'create', { id: 'client-1', userId });
    const snapshot = await collectDeviceSnapshot(userId);
    await saveClientOffline({ id: 'client-1', userId, name: 'New' });
    const db = await openDB('facelect-offline-db', 3); await db.clear('syncQueue'); db.close();
    await restoreDeviceSnapshot(userId, snapshot);
    expect((await getClientsOffline(userId))[0].name).toBe('New');
    expect(await getSyncQueue()).toHaveLength(0);
  });
  it('exports only this account and no cloud session or private keys', async () => {
    await saveClientOffline({ id: 'other', userId: 'another-user', name: 'Private' });
    localStorage.setItem('sb-example-auth-token', 'secret');
    localStorage.setItem(`facelect_expenses_${userId}`, '[]');
    const snapshot = await collectDeviceSnapshot(userId);
    expect(snapshot.data.clients).toHaveLength(0);
    expect(snapshot.local).toEqual({ [`facelect_expenses_${userId}`]: '[]' });
    expect(stripPrivateFields({ shwaryMerchantKey: 'secret', access_token: 'secret', name: 'OK' })).toEqual({ name: 'OK' });
    expect(() => validateDeviceSnapshot(snapshot, 'another-user')).toThrow();
  });
});