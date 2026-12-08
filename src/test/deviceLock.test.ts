import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { setDevicePassword, checkDevicePassword, readDeviceLock, removeDeviceLock, hasDeviceLock } from '@/lib/deviceLock';
import { unlockBiometric, encode, decode } from '@/lib/deviceLock';
import { startAuthentication } from '@simplewebauthn/browser';
import { p256 } from '@noble/curves/p256';
vi.mock('@simplewebauthn/browser', async importOriginal => ({ ...await importOriginal<typeof import('@simplewebauthn/browser')>(), startAuthentication: vi.fn() }));
beforeAll(() => { vi.stubGlobal('crypto', webcrypto); });
describe('optional offline password lock', () => {
  it('is optional by default and verifies a password locally without storing it', async () => {
    expect(hasDeviceLock(await readDeviceLock('lock-user'))).toBe(false);
    await setDevicePassword('lock-user', 'local-password-test');
    const stored = await readDeviceLock('lock-user');
    expect(JSON.stringify(stored)).not.toContain('local-password-test');
    expect(hasDeviceLock(stored)).toBe(true);
    expect(await checkDevicePassword('lock-user', 'wrong')).toBe(false);
    expect(await checkDevicePassword('lock-user', 'local-password-test')).toBe(true);
    await removeDeviceLock('lock-user');
    expect(hasDeviceLock(await readDeviceLock('lock-user'))).toBe(false);
  });
  it('rejects short passwords and slows repeated failures', async () => {
    await expect(setDevicePassword('lock-second', '123')).rejects.toThrow();
    await setDevicePassword('lock-second', 'local-password-test');
    for (let i = 0; i < 5; i++) expect(await checkDevicePassword('lock-second', 'wrong')).toBe(false);
    expect(await checkDevicePassword('lock-second', 'local-password-test')).toBe(false);
    expect((await readDeviceLock('lock-second')).retryAt).toBeGreaterThan(Date.now());
  });
  it('verifies an actual signed local assertion and rejects one without user verification', async () => {
    const pair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const proof = { id: encode(new Uint8Array([1, 2, 3])), publicKey: encode(new Uint8Array(await webcrypto.subtle.exportKey('spki', pair.publicKey))) };
    let flags = 5;
    vi.mocked(startAuthentication).mockImplementation(async ({ optionsJSON }) => {
      const client = new TextEncoder().encode(JSON.stringify({ type: 'webauthn.get', challenge: optionsJSON.challenge, origin: location.origin }));
      const authenticator = new Uint8Array(37);
      authenticator.set(new Uint8Array(await webcrypto.subtle.digest('SHA-256', new TextEncoder().encode(location.hostname)))); authenticator[32] = flags;
      const signed = new Uint8Array(69); signed.set(authenticator); signed.set(new Uint8Array(await webcrypto.subtle.digest('SHA-256', client)), 37);
      const signature = new Uint8Array(await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, signed));
      return { id: proof.id, rawId: proof.id, type: 'public-key', clientExtensionResults: {}, authenticatorAttachment: 'platform', response: { clientDataJSON: encode(client), authenticatorData: encode(authenticator), signature: encode(p256.Signature.fromCompact(signature).toDERRawBytes()) } };
    });
    expect(await unlockBiometric('lock-user', proof)).toBe(true);
    flags = 1;
    expect(await unlockBiometric('lock-user', proof)).toBe(false);
  });
});