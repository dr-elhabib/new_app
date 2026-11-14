import { MIME } from '@oriachad/shared';

export type SniffedType =
  | typeof MIME.PDF
  | typeof MIME.PNG
  | typeof MIME.JPEG
  | typeof MIME.HTML_XLS
  | 'application/zip';

const startsWith = (head: Buffer, bytes: number[]) =>
  head.length >= bytes.length && bytes.every((b, i) => head[i] === b);

/** Detect the real file type from its first bytes. The client's declared type is never trusted. */
export function sniffMime(head: Buffer): SniffedType | null {
  if (startsWith(head, [0x25, 0x50, 0x44, 0x46, 0x2d])) return MIME.PDF; // %PDF-
  if (startsWith(head, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return MIME.PNG;
  if (startsWith(head, [0xff, 0xd8, 0xff])) return MIME.JPEG;
  if (startsWith(head, [0x50, 0x4b, 0x03, 0x04])) return 'application/zip';

  // Ministry .xls files are HTML tables, not real Excel
  const text = head.slice(0, 512).toString('utf-8').trimStart().toLowerCase();
  if (text.startsWith('<') && (text.includes('<table') || text.includes('<html'))) {
    return MIME.HTML_XLS;
  }

  return null;
}

/** The stored MIME type: a ZIP counts as a spreadsheet only when it is named .xlsx. */
export function resolveMime(head: Buffer, originalName: string): string | null {
  const sniffed = sniffMime(head);
  if (sniffed === 'application/zip') {
    return originalName.toLowerCase().endsWith('.xlsx') ? MIME.XLSX : null;
  }
  // HTML files named .xls are Ministry spreadsheets
  if (sniffed === MIME.HTML_XLS) {
    const lower = originalName.toLowerCase();
    return lower.endsWith('.xls') || lower.endsWith('.html') || lower.endsWith('.htm')
      ? MIME.HTML_XLS
      : null;
  }
  return sniffed;
}
