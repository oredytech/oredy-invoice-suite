import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ handles: new Map<string, unknown>(), files: new Map<string, string>(), permission: 'granted', fail: false, client: 'Premier client' }));
vi.mock('idb', () => ({ openDB: async () => ({ get: async (_: string, key: string) => state.handles.get(key), put: async (_: string, value: unknown, key: string) => state.handles.set(key, value), close() {} }) }));
vi.mock('@/lib/deviceSnapshot', () => ({
  DEVICE_DIRECTORY: 'facelect_database',
  collectDeviceSnapshot: async (userId: string) => ({ version: 1, userId, savedAt: Date.now(), data: { profile: { userId }, clients: [{ id: 'client-1', userId, name: state.client }], invoices: [], templates: [], products: [], debts: [], subscriptions: [], contracts: [], subscriptionServices: [], exportedAt: '' }, queue: [], metadata: [], local: {}, tenantRentals: [] }),
  validateDeviceSnapshot: (value: unknown) => value,
  restoreDeviceSnapshot: vi.fn(),
}));

function fakeFolder(name: string) {
  return {
    name,
    queryPermission: vi.fn(async () => state.permission),
    requestPermission: vi.fn(async () => { state.permission = 'granted'; return 'granted'; }),
    getDirectoryHandle: vi.fn(async (child: string) => fakeFolder(`${name}/${child}`)),
    getFileHandle: vi.fn(async (file: string, options?: { create?: boolean }) => {
      const key = `${name}/${file}`;
      if (!options?.create && !state.files.has(key)) throw new DOMException('Missing', 'NotFoundError');
      return {
        getFile: async () => ({ text: async () => state.files.get(key) }),
        createWritable: async () => ({
          write: async (text: string) => { if (state.fail && name.startsWith('Documents')) throw new Error('Disk unavailable'); state.files.set(key, text); },
          close: async () => {}, abort: vi.fn(async () => {}),
        }),
      };
    }),
  };
}

beforeEach(() => {
  vi.resetModules(); state.handles.clear(); state.files.clear(); state.permission = 'granted'; state.fail = false; state.client = 'Premier client';
  Object.defineProperty(navigator, 'storage', { configurable: true, value: { getDirectory: async () => fakeFolder('private'), persisted: async () => true } });
  Object.defineProperty(window, 'showDirectoryPicker', { configurable: true, value: vi.fn(async () => fakeFolder('Documents')) });
});

describe('automatic visible folder copy', () => {
  it('creates facelect_database and a separate JSON for the authorized user', async () => {
    const { selectExternalDeviceFolder } = await import('@/lib/deviceFolder');
    await selectExternalDeviceFolder('owner');
    const json = JSON.parse(state.files.get('Documents/facelect_database/owner.json') || '{}');
    expect(json.userId).toBe('owner'); expect(json.data.clients[0].name).toBe('Premier client');
    expect(state.files.has('private/facelect_database/owner/database.json')).toBe(true);
    await selectExternalDeviceFolder('other');
    expect(state.files.has('Documents/facelect_database/owner.json')).toBe(true);
    expect(JSON.parse(state.files.get('Documents/facelect_database/other.json') || '{}').userId).toBe('other');
  });
  it('automatically copies edits without opening the picker again', async () => {
    const { selectExternalDeviceFolder, saveDeviceFolder } = await import('@/lib/deviceFolder');
    await selectExternalDeviceFolder('owner'); state.client = 'Client modifié hors ligne'; await saveDeviceFolder('owner');
    expect(JSON.parse(state.files.get('Documents/facelect_database/owner.json') || '{}').data.clients[0].name).toBe('Client modifié hors ligne');
    expect(Reflect.get(window, 'showDirectoryPicker')).toHaveBeenCalledTimes(1);
  });
  it('never prompts automatically and keeps the private copy when authorization is lost', async () => {
    const { selectExternalDeviceFolder, saveDeviceFolder, getFolderStatus, authorizeExternalDeviceFolder } = await import('@/lib/deviceFolder');
    await selectExternalDeviceFolder('owner');
    const handle = state.handles.get('owner') as ReturnType<typeof fakeFolder>;
    state.permission = 'prompt'; state.client = 'Nouvelle saisie'; await saveDeviceFolder('owner');
    expect(getFolderStatus().externalPermission).toBe('prompt');
    expect(handle.requestPermission).not.toHaveBeenCalled();
    expect(JSON.parse(state.files.get('private/facelect_database/owner/database.json') || '{}').data.clients[0].name).toBe('Nouvelle saisie');
    await authorizeExternalDeviceFolder('owner');
    expect(handle.requestPermission).toHaveBeenCalledTimes(1);
    expect(JSON.parse(state.files.get('Documents/facelect_database/owner.json') || '{}').data.clients[0].name).toBe('Nouvelle saisie');
  });
  it('retries a failed visible write even if the private copy is unchanged', async () => {
    const { selectExternalDeviceFolder, saveDeviceFolder, getFolderStatus } = await import('@/lib/deviceFolder');
    await selectExternalDeviceFolder('owner'); state.fail = true; state.client = 'Copie à reprendre'; await saveDeviceFolder('owner');
    expect(getFolderStatus().error).toBeNull(); expect(getFolderStatus().externalError).toBeTruthy();
    state.fail = false; await saveDeviceFolder('owner');
    expect(getFolderStatus().externalError).toBeNull();
    expect(JSON.parse(state.files.get('Documents/facelect_database/owner.json') || '{}').data.clients[0].name).toBe('Copie à reprendre');
  });
});