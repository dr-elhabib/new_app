/** Prints a PDF blob using a hidden iframe, falling back to a new tab if printing is unavailable. */
export function printPdf(blob: Blob, win: Window = window): Promise<void> {
  const url = URL.createObjectURL(blob);
  const doc = win.document;
  const iframe = doc.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.src = url;

  return new Promise<void>((resolve) => {
    let settled = false;
    const finish = (revokeLater: boolean) => {
      if (settled) return;
      settled = true;
      if (revokeLater) {
        setTimeout(() => {
          iframe.remove();
          URL.revokeObjectURL(url);
        }, 1000);
      }
      resolve();
    };

    const triggerPrint = () => {
      const cw = iframe.contentWindow;
      if (cw && typeof cw.print === 'function') {
        cw.focus();
        cw.print();
        finish(true);
      } else {
        iframe.remove();
        win.open(url, '_blank', 'noopener');
        finish(false);
      }
    };

    iframe.addEventListener('load', triggerPrint, { once: true });
    doc.body.appendChild(iframe);
  });
}
