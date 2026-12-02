/** How long the PDF may take to load in the hidden frame before printing gives up. */
const LOAD_TIMEOUT_MS = 15_000;
/** Cleanup when `afterprint` never fires (some browsers don't send it for a PDF frame). */
const AFTERPRINT_FALLBACK_MS = 60_000;
/** How long a PDF opened in a new tab keeps its object URL: enough for the tab to load it. */
const OPENED_TAB_URL_LIFETIME_MS = 60_000;

/**
 * Prints a PDF blob using a hidden iframe, falling back to a new tab if printing is unavailable.
 * Resolves once the print dialog was opened; rejects if the PDF does not load in time.
 */
export function printPdf(blob: Blob, win: Window = window): Promise<void> {
  const url = URL.createObjectURL(blob);
  const doc = win.document;
  const iframe = doc.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.src = url;

  let cleanedUp = false;
  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    iframe.remove();
    URL.revokeObjectURL(url);
  };

  return new Promise<void>((resolve, reject) => {
    const loadTimer = setTimeout(() => {
      iframe.removeEventListener('load', onLoad);
      cleanup();
      reject(new Error('تعذر تحميل الملف للطباعة.'));
    }, LOAD_TIMEOUT_MS);

    function onLoad() {
      clearTimeout(loadTimer);
      const cw = iframe.contentWindow;
      if (cw && typeof cw.print === 'function') {
        const fallback = setTimeout(cleanup, AFTERPRINT_FALLBACK_MS);
        cw.addEventListener(
          'afterprint',
          () => {
            clearTimeout(fallback);
            cleanup();
          },
          { once: true },
        );
        cw.focus();
        cw.print();
      } else {
        iframe.remove();
        win.open(url, '_blank', 'noopener');
        setTimeout(cleanup, OPENED_TAB_URL_LIFETIME_MS);
      }
      resolve();
    }

    iframe.addEventListener('load', onLoad, { once: true });
    doc.body.appendChild(iframe);
  });
}

/** Saves a blob as a file: the anchor is attached while clicked, its URL revoked a tick later. */
export function downloadBlob(blob: Blob, filename: string, doc: Document = document): void {
  const url = URL.createObjectURL(blob);
  const a = doc.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  doc.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 0);
}
