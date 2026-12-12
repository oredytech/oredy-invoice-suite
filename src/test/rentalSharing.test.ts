import { describe, expect, it } from 'vitest';
import { safeRentalReturn, rentalShareMessage, rentalSharePayload } from '@/lib/rentalSharing';
import type { TenantRental } from '@/lib/tenantRentals';
describe('rental sharing privacy', () => {
  it('keeps only same-app rental return paths', () => {
    expect(safeRentalReturn('/location-partagee/12345678-abcd-1234-abcd-123456789abc')).toBe('/location-partagee/12345678-abcd-1234-abcd-123456789abc');
    expect(safeRentalReturn('https://other.example')).toBeNull();
    expect(safeRentalReturn('//other.example')).toBeNull();
    expect(safeRentalReturn('/admin')).toBeNull();
  });
  it('never publishes local flags or cloud credentials', () => {
    const r = { id: 'r', user_id: 't', name: 'Maison', payments: [], access_token: 'private', pending: true } as unknown as TenantRental;
    const payload = rentalSharePayload(r);
    expect(payload.name).toBe('Maison');
    expect(payload).not.toHaveProperty('access_token');
    expect(payload).not.toHaveProperty('pending');
  });
  it('shares a link with approval stated, without inventing payment confirmation', () => {
    const message = rentalShareMessage('Maison', 'https://facelect.com/location-partagee/token');
    expect(message).toContain('https://facelect.com/location-partagee/token');
    expect(message).toContain('Je confirmerai votre demande');
    expect(message).not.toContain('loyer payé');
  });
});