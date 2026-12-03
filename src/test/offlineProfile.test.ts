import { describe, expect, it } from 'vitest';
import type { OfflineProfile } from '@/lib/offlineDatabase';
import { buildLegalSnapshot, normalizeLegalFields } from '@/lib/legalInfo';

describe('offline profile legal snapshot', () => {
  it('keeps cached legal values and field configuration available to invoices', () => {
    const profile: OfflineProfile = {
      userId: 'test-user',
      companyName: 'Test company',
      companyEmail: null,
      companyPhone: null,
      companyWebsite: null,
      sector: 'enterprise',
      primaryCurrency: 'CDF',
      legalForm: 'SARL',
      rccm: 'TEST-RCCM',
      legalFieldsConfig: [{ key: 'rccm', enabled: true }],
      updatedAt: 1,
    };
    const snapshot = buildLegalSnapshot(profile, normalizeLegalFields(profile.legalFieldsConfig));
    expect(snapshot.rccm).toBe('TEST-RCCM');
    expect(snapshot.legalForm).toBe('SARL');
    expect(snapshot.fields.find(field => field.key === 'rccm')?.enabled).toBe(true);
  });

  it('supports older cached profiles without optional fiscal settings', () => {
    const profile: OfflineProfile = {
      userId: 'legacy-user', companyName: null, companyEmail: null,
      companyPhone: null, companyWebsite: null, updatedAt: 1,
    };
    const snapshot = buildLegalSnapshot(profile, normalizeLegalFields(profile.legalFieldsConfig));
    expect(snapshot.rccm).toBeNull();
    expect(snapshot.fields.length).toBeGreaterThan(0);
  });
});