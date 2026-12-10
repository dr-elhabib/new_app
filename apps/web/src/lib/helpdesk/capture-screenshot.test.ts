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
    Object.defineProperty(document.documentElement, 'scrollHeight', { value: 0, configurable: true });
    Object.defineProperty(document.documentElement, 'scrollWidth', { value: 0, configurable: true });
    document.body.innerHTML = '';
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

  it('sizes the scale on the full document height, not the viewport', async () => {
    Object.defineProperty(window, 'innerWidth', { value: 1000, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    Object.defineProperty(window, 'devicePixelRatio', { value: 2, configurable: true });
    Object.defineProperty(document.documentElement, 'scrollHeight', { value: 9600, configurable: true });
    Object.defineProperty(document.documentElement, 'scrollWidth', { value: 1000, configurable: true });

    vi.mocked(ms.domToJpeg).mockResolvedValueOnce('data:image/jpeg;base64,/9j/');
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(new Blob(['jpeg'])));

    await captureScreenshot();
    expect(ms.domToJpeg).toHaveBeenCalledWith(
      document.documentElement,
      expect.objectContaining({ scale: 0.2 }),
    );
  });

  it('drops an image bigger than maxBytes instead of failing the report', async () => {
    vi.mocked(ms.domToJpeg).mockResolvedValueOnce('data:image/jpeg;base64,/9j/');
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(new Blob(['x'.repeat(100)])));

    expect(await captureScreenshot({ maxBytes: 10 })).toBeNull();
  });

  it('leaves out open portalled dialogs when asked', async () => {
    const dialog = document.createElement('div');
    dialog.setAttribute('data-state', 'open');
    const page = document.createElement('main');
    document.body.append(page, dialog);

    vi.mocked(ms.domToJpeg).mockResolvedValueOnce('data:image/jpeg;base64,/9j/');
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(new Blob(['jpeg'])));

    await captureScreenshot({ excludeOpenDialogs: true });
    // The filter keeps the page and drops the open dialog layer.
    const keepsPageDropsDialog = {
      asymmetricMatch: (filter: (node: Node) => boolean) => !filter(dialog) && filter(page),
    };
    expect(ms.domToJpeg).toHaveBeenCalledWith(
      document.documentElement,
      expect.objectContaining({ filter: keepsPageDropsDialog }),
    );
  });
});
