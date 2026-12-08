import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { openDB } from 'idb';
import { getCurrentOfflineSession, logoutOffline } from '@/lib/offlineAuth';
describe('device session expiry', () => {
  it('restores an existing session older than 30 days until explicit logout', async () => {
    const db = await openDB('facelect-offline-auth', 1, { upgrade(db) {
      const users = db.createObjectStore('users', { keyPath: 'id' });
      users.createIndex('by-email', 'email', { unique: true });
      db.createObjectStore('sessions', { keyPath: 'token' });
    } });
    await db.put('users', { id: 'offline-owner', email: 'demo@example.com' });
    await db.put('sessions', { token: 'device-only-test-token', userId: 'offline-owner', expiresAt: Date.now() - 31 * 86400000 });
    localStorage.setItem('facelect-offline-token', 'device-only-test-token');
    expect((await getCurrentOfflineSession())?.user.id).toBe('offline-owner');
    await logoutOffline();
    expect(await getCurrentOfflineSession()).toBeNull();
    db.close();
  });
});