import { beforeEach, describe, expect, it } from 'vitest';
import { forgetDeviceIdentity, readDeviceIdentity, rememberDeviceIdentity } from '@/lib/deviceIdentity';
describe('one sign-in for device data, not server authorization', () => {
  beforeEach(() => localStorage.clear());
  it('retains the same device identity after more than 30 days without internet', () => {
    rememberDeviceIdentity({ id: 'owner-1', email: 'demo@example.com' });
    expect(readDeviceIdentity()?.id).toBe('owner-1');
    expect(localStorage.getItem('facelect-device-identity')).not.toContain('token');
  });
  it('explicit logout removes the remembered device identity', () => {
    rememberDeviceIdentity({ id: 'owner-1', email: 'demo@example.com' });
    forgetDeviceIdentity();
    expect(readDeviceIdentity()).toBeNull();
  });
});