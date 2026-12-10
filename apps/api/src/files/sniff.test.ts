import { describe, expect, it } from 'vitest';
import { samples } from '../../test/support/sample-files';
import { isHtmlSpreadsheet, readHtmlGrid } from '../imports/html-grid';
import { resolveMime, sniffMime } from './sniff';

describe('sniffMime', () => {
  it('recognises each signature', () => {
    expect(sniffMime(samples.pdf)).toBe('application/pdf');
    expect(sniffMime(samples.png)).toBe('image/png');
    expect(sniffMime(samples.jpg)).toBe('image/jpeg');
    expect(sniffMime(samples.xlsx)).toBe('application/zip');
  });

  it('rejects a text file named .pdf', () => {
    expect(sniffMime(samples.fakePdf)).toBeNull();
  });

  it('treats a ZIP as spreadsheet only with .xlsx or .xls extension', () => {
    expect(resolveMime(samples.xlsx, 'notes.XLSX')).toBe(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    expect(resolveMime(samples.xlsx, 'notes.xls')).toBe(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    expect(resolveMime(samples.xlsx, 'archive.zip')).toBeNull();
  });

  it('recognises OLE2 .xls and HTML .xls spreadsheets', () => {
    const ole2 = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0x00]);
    expect(sniffMime(ole2)).toBe('application/vnd.ms-excel');
    expect(resolveMime(ole2, 'grades.xls')).toBe('application/vnd.ms-excel');
    expect(resolveMime(ole2, 'document.doc')).toBeNull();

    const htmlXls = Buffer.from('\uFEFF<html><table><tr><td>1</td></tr></table></html>', 'utf-8');
    expect(sniffMime(htmlXls)).toBe('text/html');
    expect(resolveMime(htmlXls, 'export.xls')).toBe('text/html');

    // Ministry .xls with a >512-byte injected <script>/<link> prefix before <html><table>
    const longPrefix = `<script src="https://example.com/${'a'.repeat(700)}.js"></script><br>`;
    const prefixedHtmlXls = Buffer.from(
      `${longPrefix}<html><body><table><tr><th>اللقب</th><th>الاسم</th></tr><tr><td>أحمد</td><td>علي</td></tr></table></body></html>`,
      'utf-8',
    );
    expect(sniffMime(prefixedHtmlXls)).toBe('text/html');
    expect(resolveMime(prefixedHtmlXls, 'Eleve 2025-2026 (1).xls')).toBe('text/html');
    expect(isHtmlSpreadsheet(prefixedHtmlXls)).toBe(true);
    expect(readHtmlGrid(prefixedHtmlXls)).toEqual([
      ['اللقب', 'الاسم'],
      ['أحمد', 'علي'],
    ]);
  });

  it('accepts .json objects and rejects disguised json', () => {
    expect(resolveMime(Buffer.from(' {"a":1}'), 's.json')).toBe('application/json');
    expect(resolveMime(Buffer.from('{"a":1}'), 's.png')).toBeNull();
    expect(resolveMime(Buffer.from('<html>'), 's.json')).toBeNull();
  });
});
