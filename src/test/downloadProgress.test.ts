import { describe, expect, it } from 'vitest';
import { beginDownloads, reportDownload, getDownloadSnapshot } from '@/lib/downloadProgress';
describe('automatic device downloads', () => {
  it('counts only successful device saves and never claims 100 percent after a failed request', () => {
    beginDownloads('owner', ['clients', 'invoices']);
    reportDownload('owner:clients', 'done');
    reportDownload('owner:invoices', 'failed');
    expect(getDownloadSnapshot()).toMatchObject({ percent: 50, failed: 1, completed: false });
    reportDownload('owner:invoices', 'done');
    expect(getDownloadSnapshot()).toMatchObject({ percent: 100, failed: 0, completed: true });
  });
  it('ignores downloads from another account', () => {
    beginDownloads('owner', ['clients']);
    reportDownload('other:clients', 'done');
    expect(getDownloadSnapshot().percent).toBe(0);
  });
});