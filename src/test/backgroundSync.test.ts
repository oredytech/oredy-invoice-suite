import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ queue: vi.fn(), remove: vi.fn(), sync: vi.fn() }));
vi.mock('@/lib/offlineDatabase', () => ({ getSyncQueue: mocks.queue, removeSyncQueueItem: mocks.remove }));
vi.mock('@/lib/cloudSync', () => ({ syncOfflineQueueItem: mocks.sync }));
import { BACKGROUND_SYNC_DELAY, flushLocalChanges } from '@/lib/backgroundSync';
const item = (age: number) => ({ id: 'pending', type: 'expense', action: 'create', data: { id: 'expense-21', userId: 'owner', amount: 21 }, timestamp: Date.now() - age });
beforeEach(() => { vi.clearAllMocks(); vi.spyOn(Date, 'now').mockReturnValue(1796500000000); mocks.sync.mockReset(); mocks.sync.mockResolvedValue(undefined); });
afterEach(() => vi.restoreAllMocks());
describe('device writes before background synchronization', () => {
  it('waits two minutes before sending a newly saved record', async () => {
    expect(BACKGROUND_SYNC_DELAY).toBe(120000);
    mocks.queue.mockResolvedValue([item(119999)]);
    await flushLocalChanges('owner');
    expect(mocks.sync).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
  });
  it('sends the saved record once it is old enough', async () => {
    mocks.queue.mockResolvedValue([item(120001)]);
    await flushLocalChanges('owner');
    expect(mocks.sync).toHaveBeenCalledOnce();
    expect(mocks.remove).toHaveBeenCalledWith('pending');
  });
  it('retains unsent data when the connection fails', async () => {
    mocks.queue.mockResolvedValue([item(120001)]);
    mocks.sync.mockRejectedValue(new Error('No internet'));
    await flushLocalChanges('owner');
    expect(mocks.remove).not.toHaveBeenCalled();
  });
  it('never sends another account’s device records', async () => {
    mocks.queue.mockResolvedValue([item(120001)]);
    await flushLocalChanges('other-user');
    expect(mocks.sync).not.toHaveBeenCalled();
  });
});