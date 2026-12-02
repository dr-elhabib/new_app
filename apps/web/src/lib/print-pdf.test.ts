import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { downloadBlob, printPdf } from './print-pdf';

/** A stand-in iframe window: real events, spied print/focus. */
function fakeFrameWindow() {
  return Object.assign(new EventTarget(), { print: vi.fn(), focus: vi.fn() });
}

describe('printPdf', () => {
  const originalCreateObjectUrl = URL.createObjectURL;
  const originalRevokeObjectUrl = URL.revokeObjectURL;

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:mock-pdf');
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    URL.createObjectURL = originalCreateObjectUrl;
    URL.revokeObjectURL = originalRevokeObjectUrl;
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('creates an iframe and calls contentWindow.print on load', async () => {
    const blob = new Blob(['%PDF'], { type: 'application/pdf' });
    const promise = printPdf(blob, window);
    const iframe = document.querySelector('iframe');
    expect(iframe).not.toBeNull();

    const frameWindow = fakeFrameWindow();
    Object.defineProperty(iframe, 'contentWindow', { value: frameWindow, configurable: true });

    iframe?.dispatchEvent(new Event('load'));
    await promise;
    expect(frameWindow.focus).toHaveBeenCalled();
    expect(frameWindow.print).toHaveBeenCalled();
  });

  it('keeps the PDF until the print dialog closes, then cleans up', async () => {
    vi.useFakeTimers();
    const promise = printPdf(new Blob(['%PDF']), window);
    const iframe = document.querySelector('iframe')!;
    const frameWindow = fakeFrameWindow();
    Object.defineProperty(iframe, 'contentWindow', { value: frameWindow, configurable: true });
    iframe.dispatchEvent(new Event('load'));
    await promise;

    vi.advanceTimersByTime(5_000);
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    expect(iframe.isConnected).toBe(true);

    frameWindow.dispatchEvent(new Event('afterprint'));
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-pdf');
    expect(iframe.isConnected).toBe(false);
  });

  it('cleans up after a long fallback when afterprint never fires', async () => {
    vi.useFakeTimers();
    const promise = printPdf(new Blob(['%PDF']), window);
    const iframe = document.querySelector('iframe')!;
    Object.defineProperty(iframe, 'contentWindow', { value: fakeFrameWindow(), configurable: true });
    iframe.dispatchEvent(new Event('load'));
    await promise;

    vi.advanceTimersByTime(59_000);
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1_000);
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
    expect(iframe.isConnected).toBe(false);
  });

  it('rejects and cleans up when the PDF never loads', async () => {
    vi.useFakeTimers();
    const promise = printPdf(new Blob(['%PDF']), window);
    const outcome = promise.then(
      () => 'resolved',
      (err: unknown) => (err instanceof Error ? err.message : 'rejected'),
    );

    vi.advanceTimersByTime(15_000);

    await expect(outcome).resolves.toBe('تعذر تحميل الملف للطباعة.');
    expect(document.querySelector('iframe')).toBeNull();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-pdf');
  });

  it('falls back to window.open when iframe has no contentWindow.print, and revokes later', async () => {
    vi.useFakeTimers();
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const blob = new Blob(['%PDF'], { type: 'application/pdf' });
    const promise = printPdf(blob, window);
    const iframe = document.querySelector('iframe');
    Object.defineProperty(iframe, 'contentWindow', { value: null, configurable: true });

    iframe?.dispatchEvent(new Event('load'));
    await promise;
    expect(openSpy).toHaveBeenCalledWith('blob:mock-pdf', '_blank', 'noopener');
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();

    vi.advanceTimersByTime(60_000);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-pdf');
  });
});

describe('downloadBlob', () => {
  const originalCreateObjectUrl = URL.createObjectURL;
  const originalRevokeObjectUrl = URL.revokeObjectURL;

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:mock-download');
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    URL.createObjectURL = originalCreateObjectUrl;
    URL.revokeObjectURL = originalRevokeObjectUrl;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('clicks an anchor attached to the page and revokes its URL only after a tick', () => {
    vi.useFakeTimers();
    let connectedOnClick: boolean | null = null;
    let downloadName = '';
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      connectedOnClick = this.isConnected;
      downloadName = this.download;
    });

    downloadBlob(new Blob(['%PDF']), 'report.pdf');

    expect(connectedOnClick).toBe(true);
    expect(downloadName).toBe('report.pdf');
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();

    vi.runAllTimers();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-download');
    expect(document.querySelector('a[download]')).toBeNull();
  });
});
