import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { addToSyncQueue, bulkSaveClients, getClientsOffline, getMetadata, getSyncQueue, mergeRentalRemoteLocally, saveClientOffline, saveRentalLocally } from '@/lib/offlineDatabase';

describe('pending device edits survive a slow cloud response', () => {
  it('does not replace the client saved on this device with an older cloud copy', async () => {
    const local = { id: 'client-local', userId: 'local-test', name: 'Client local', createdAt: '2026-12-05', updatedAt: '2026-12-05T21:00:00Z' };
    await saveClientOffline(local);
    await addToSyncQueue('client', 'update', local);
    await bulkSaveClients([{ ...local, name: 'Ancien nom', updatedAt: '2026-12-05T20:00:00Z' }]);
    expect((await getClientsOffline('local-test'))[0].name).toBe('Client local');
  });
  it('does not resurrect a client removed locally while a request is pending', async () => {
    const local = { id: 'deleted-client', userId: 'delete-test', name: 'Supprimé', createdAt: '2026-12-05', updatedAt: '2026-12-05' };
    await addToSyncQueue('client', 'delete', local);
    await bulkSaveClients([local]);
    expect(await getClientsOffline('delete-test')).toEqual([]);
  });
  it('commits the rental cache and its queue entry together before any server call', async () => {
    const row = { id: 'property-local', user_id: 'rental-test', name: 'Logement local', default_rent: 21 };
    const data = { id: row.id, userId: 'rental-test', table: 'properties', row };
    await saveRentalLocally('rental-test-cache', data, 'update');
    expect(await getMetadata('rental-test-cache')).toEqual([row]);
    expect((await getSyncQueue()).find(q => q.data.id === row.id)).toMatchObject({ type: 'rental', action: 'update', data });
  });
  it('preserves the saved rent amount instead of applying a delayed response', async () => {
    await mergeRentalRemoteLocally('rental-test-cache', 'rental-test', 'properties', [{ id: 'property-local', default_rent: 10 }]);
    expect((await getMetadata('rental-test-cache'))[0].default_rent).toBe(21);
  });
  it('preserves a rental deletion when the server still lists the old record', async () => {
    await saveRentalLocally('rental-delete-cache', { id: 'removed', userId: 'rental-delete', table: 'properties', row: { id: 'removed' } }, 'delete');
    await mergeRentalRemoteLocally('rental-delete-cache', 'rental-delete', 'properties', [{ id: 'removed' }]);
    expect(await getMetadata('rental-delete-cache')).toEqual([]);
  });
});