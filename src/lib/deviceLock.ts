import { openDB } from 'idb';
import { startAuthentication, startRegistration, browserSupportsWebAuthn, platformAuthenticatorIsAvailable } from '@simplewebauthn/browser';
import { p256 } from '@noble/curves/p256';

type PasswordProof = { salt: string; hash: string };
type BiometricProof = { id: string; publicKey: string };
export type DeviceLock = { password?: PasswordProof; biometric?: BiometricProof; failures?: number; retryAt?: number };
const database = () => openDB('facelect-device-security', 1, { upgrade(db) { db.createObjectStore('locks'); } });
export const encode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const decode = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), char => char.charCodeAt(0));
const bytes = (value: Uint8Array): ArrayBuffer => new Uint8Array(value).buffer;
export async function readDeviceLock(userId: string): Promise<DeviceLock> {
  const db = await database(); const value = await db.get('locks', userId); db.close(); return value || {};
}
async function writeLock(userId: string, lock: DeviceLock) { const db = await database(); await db.put('locks', lock, userId); db.close(); }
export const hasDeviceLock = (lock: DeviceLock) => Boolean(lock.password || lock.biometric);
async function derive(password: string, salt: Uint8Array) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return encode(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: bytes(salt), iterations: 210_000, hash: 'SHA-256' }, key, 256)));
}
export async function setDevicePassword(userId: string, password: string) {
  if (password.length < 8) throw new Error('Le mot de passe doit contenir au moins 8 caractères');
  const salt = crypto.getRandomValues(new Uint8Array(32));
  await writeLock(userId, { ...await readDeviceLock(userId), password: { salt: encode(salt), hash: await derive(password, salt) }, failures: 0, retryAt: 0 });
}
export async function checkDevicePassword(userId: string, password: string): Promise<boolean> {
  const lock = await readDeviceLock(userId);
  if (!lock.password || (lock.retryAt || 0) > Date.now()) return false;
  const hash = await derive(password, decode(lock.password.salt));
  let difference = hash.length ^ lock.password.hash.length;
  for (let i = 0; i < hash.length; i++) difference |= hash.charCodeAt(i) ^ lock.password.hash.charCodeAt(i);
  const valid = difference === 0;
  const failures = valid ? 0 : (lock.failures || 0) + 1;
  await writeLock(userId, { ...lock, failures, retryAt: failures >= 5 ? Date.now() + 30_000 : 0 });
  return valid;
}
export async function canUseBiometrics() { return browserSupportsWebAuthn() && await platformAuthenticatorIsAvailable(); }
/** Verify locally: this credential never authenticates the user to the cloud. */
export async function unlockBiometric(userId: string, proof?: BiometricProof): Promise<boolean> {
  const credential = proof || (await readDeviceLock(userId)).biometric;
  if (!credential) return false;
  const challenge = encode(crypto.getRandomValues(new Uint8Array(32)));
  const response = await startAuthentication({ optionsJSON: { challenge, rpId: location.hostname,
    allowCredentials: [{ id: credential.id, type: 'public-key' }], userVerification: 'required', timeout: 60_000 } });
  const client = decode(response.response.clientDataJSON);
  const json = JSON.parse(new TextDecoder().decode(client));
  if (response.id !== credential.id || json.type !== 'webauthn.get' || json.challenge !== challenge || json.origin !== location.origin || json.crossOrigin === true) return false;
  const auth = decode(response.response.authenticatorData);
  const rpHash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(location.hostname)));
  if (auth.length < 37 || (auth[32] & 5) !== 5 || !rpHash.every((byte, i) => byte === auth[i])) return false;
  const clientHash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes(client)));
  const signed = new Uint8Array(auth.length + clientHash.length); signed.set(auth); signed.set(clientHash, auth.length);
  const signature = p256.Signature.fromDER(decode(response.response.signature)).toCompactRawBytes();
  const key = await crypto.subtle.importKey('spki', bytes(decode(credential.publicKey)), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, bytes(signature), bytes(signed));
}
export async function registerBiometric(userId: string, email: string) {
  const response = await startRegistration({ optionsJSON: {
    challenge: encode(crypto.getRandomValues(new Uint8Array(32))), rp: { name: 'FACELECT', id: location.hostname },
    user: { id: encode(new TextEncoder().encode(userId)), name: email, displayName: 'FACELECT sur cet appareil' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }], attestation: 'none',
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
    timeout: 60_000,
  } });
  if (!response.response.publicKey || response.response.publicKeyAlgorithm !== -7) throw new Error('Protection biométrique indisponible');
  const biometric = { id: response.id, publicKey: response.response.publicKey };
  if (!await unlockBiometric(userId, biometric)) throw new Error('Vérification de l’appareil échouée');
  await writeLock(userId, { ...await readDeviceLock(userId), biometric });
}
/** Caller must first verify the existing local lock or reauthenticate to the cloud. */
export async function removeDeviceLock(userId: string) { await writeLock(userId, {}); }