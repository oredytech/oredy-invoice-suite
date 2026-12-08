export interface DeviceIdentity { id: string; email: string; created_at?: string }
const KEY = 'facelect-device-identity';
/** Local identity is not a cloud credential and never grants server access. */
export function rememberDeviceIdentity(user: DeviceIdentity) {
  localStorage.setItem(KEY, JSON.stringify({ id: user.id, email: user.email, created_at: user.created_at }));
}
export function readDeviceIdentity(): DeviceIdentity | null {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || 'null');
    return typeof value?.id === 'string' && typeof value?.email === 'string' ? value : null;
  } catch { return null; }
}
export function forgetDeviceIdentity() { localStorage.removeItem(KEY); }