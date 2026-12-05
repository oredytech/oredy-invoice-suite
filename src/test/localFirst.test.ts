import { describe, expect, it, vi } from 'vitest';
import { loadLocalFirst } from '@/lib/localFirst';

describe('local data on a weak or unusable connection', () => {
  it('finishes loading cached data without waiting for a server that never answers', async () => {
    const publish = vi.fn();
    const ready = vi.fn();
    await loadLocalFirst({ key: 'weak-network', readLocal: async () => [{ id: 'saved-invoice', total: 21 }], publish, ready,
      refresh: () => new Promise(() => {}) });
    expect(publish).toHaveBeenCalledWith([{ id: 'saved-invoice', total: 21 }]);
    expect(ready).toHaveBeenCalledOnce();
  });
  it('makes an empty local collection usable too instead of leaving a spinner', async () => {
    const ready = vi.fn();
    const publish = vi.fn();
    await loadLocalFirst({ key: 'empty', readLocal: async () => [], publish, ready, refresh: () => new Promise(() => {}) });
    expect(publish).toHaveBeenCalledWith([]);
    expect(ready).toHaveBeenCalledOnce();
  });
  it('keeps local data when mobile data is on but the request fails', async () => {
    const publish = vi.fn();
    await loadLocalFirst({ key: 'no-bundle', readLocal: async () => [21], publish, ready: vi.fn(),
      refresh: async () => { throw new Error('Network unavailable'); } });
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(publish.mock.calls).toEqual([[[21]]]);
  });
  it('publishes the device edits made during a delayed refresh rather than the old response', async () => {
    let data = 21;
    let finish: (() => void) | undefined;
    const publish = vi.fn();
    await loadLocalFirst({ key: 'edited', readLocal: async () => data, publish, ready: vi.fn(),
      refresh: () => new Promise<void>(resolve => { finish = resolve; }) });
    data = 42;
    finish?.();
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(publish.mock.calls).toEqual([[21], [42]]);
  });
});