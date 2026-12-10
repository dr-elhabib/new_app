import { afterEach, describe, expect, it, vi } from 'vitest';
import * as ms from 'modern-screenshot';
import { captureScreenshot } from './capture-screenshot';

vi.mock('modern-screenshot', () => ({
  domToJpeg: vi.fn(),
}));

describe('captureScreenshot', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it('falls back to null when capture rejects or times out', async () => {
    vi.mocked(ms.domToJpeg).mockRejectedValueOnce(new Error('failed'));
    expect(await captureScreenshot()).toBeNull();

    vi.mocked(ms.domToJpeg).mockImplementationOnce(() => new Promise(() => {}));
    expect(await captureScreenshot({ timeoutMs: 50 })).toBeNull();
  });

  it('scales so the longest side is at most 1920', async () => {
    Object.defineProperty(window, 'innerWidth', { value: 3840, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 2160, configurable: true });
    Object.defineProperty(window, 'devicePixelRatio', { value: 2, configurable: true });

    const blob = new Blob(['jpeg'], { type: 'image/jpeg' });
    vi.mocked(ms.domToJpeg).mockResolvedValueOnce('data:image/jpeg;base64,/9j/');
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(blob));

    const out = await captureScreenshot({ maxSide: 1920 });
    expect(out).toBeInstanceOf(Blob);
    expect(ms.domToJpeg).toHaveBeenCalledWith(
      document.documentElement,
      expect.objectContaining({ quality: 0.8, scale: 0.5 }),
    );
  });
});
