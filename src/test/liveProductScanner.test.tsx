import { act, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LiveProductScanner } from '@/components/stock/LiveProductScanner';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('live scanner camera lifecycle', () => {
  it('releases every camera track when the popup closes', async () => {
    const stop = vi.fn();
    const getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [{ stop }] });
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    const { unmount } = render(<LiveProductScanner active onFrame={async () => false} />);
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledWith({ video: { facingMode: { ideal: 'environment' } }, audio: false }));
    await act(async () => {});
    unmount();
    expect(stop).toHaveBeenCalled();
  });

  it('releases a camera permission granted after the popup has closed', async () => {
    const stop = vi.fn();
    let grant: ((value: unknown) => void) | undefined;
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: () => new Promise(resolve => { grant = resolve; }) } });
    const { unmount } = render(<LiveProductScanner active onFrame={async () => false} />);
    unmount();
    await act(async () => { grant?.({ getTracks: () => [{ stop }] }); });
    expect(stop).toHaveBeenCalledOnce();
  });
});