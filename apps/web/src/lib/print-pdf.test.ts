import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { printPdf } from './print-pdf';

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
    vi.restoreAllMocks();
  });

  it('creates an iframe and calls contentWindow.print on load', async () => {
    const blob = new Blob(['%PDF'], { type: 'application/pdf' });
    const promise = printPdf(blob, window);
    const iframe = document.querySelector('iframe');
    expect(iframe).not.toBeNull();

    const printSpy = vi.fn();
    const focusSpy = vi.fn();
    Object.defineProperty(iframe, 'contentWindow', {
      value: { print: printSpy, focus: focusSpy },
      configurable: true,
    });

    iframe?.dispatchEvent(new Event('load'));
    await promise;
    expect(focusSpy).toHaveBeenCalled();
    expect(printSpy).toHaveBeenCalled();
  });

  it('falls back to window.open when iframe has no contentWindow.print', async () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const blob = new Blob(['%PDF'], { type: 'application/pdf' });
    const promise = printPdf(blob, window);
    const iframe = document.querySelector('iframe');
    Object.defineProperty(iframe, 'contentWindow', { value: null, configurable: true });

    iframe?.dispatchEvent(new Event('load'));
    await promise;
    expect(openSpy).toHaveBeenCalledWith('blob:mock-pdf', '_blank', 'noopener');
  });
});
