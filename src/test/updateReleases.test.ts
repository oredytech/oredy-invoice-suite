import { describe, expect, it } from 'vitest';
import { GUIDE_URL, UPDATE_RELEASES, releaseEmail } from '@/config/updateReleases';

describe('visual studio update communication', () => {
  it('has a real screenshot, usage steps and a guide link without emojis', () => {
    const release = UPDATE_RELEASES.find((item) => item.releaseId === '2026-12-05-free-template-studio');
    expect(release).toBeDefined();
    expect(release?.image).toContain('guide-free-template-studio.png');
    expect(release?.steps.length).toBeGreaterThanOrEqual(5);
    const email = releaseEmail(release!, 'https://facelect.com');
    expect(email.html).toContain(`${GUIDE_URL}#edition-modele`);
    expect(email.html).toContain('<img');
    expect(email.subject + email.html).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);
  });
});
