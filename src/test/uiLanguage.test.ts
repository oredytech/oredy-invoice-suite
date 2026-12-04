import { describe, it, expect } from 'vitest';
import { translate, EN } from '@/i18n/uiLanguage';
import { navigationGroups } from '@/config/navigation';

describe('UI language', () => {
  it('translates every menu label and group to English', () => {
    for (const g of navigationGroups) {
      expect(EN[g.label]).toBeTruthy();
      for (const i of g.items) expect(EN[i.label], i.label).toBeTruthy();
    }
  });
  it('keeps French unchanged and falls back for unknown text', () => {
    expect(translate('Rapports', 'fr')).toBe('Rapports');
    expect(translate('Rapports', 'en')).toBe('Reports');
    expect(translate('Texte inconnu', 'en')).toBe('Texte inconnu');
  });
});
