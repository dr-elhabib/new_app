import { describe, expect, it } from 'vitest';
import { samples } from '../../test/support/sample-files';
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

  it('treats a ZIP as xlsx only with the .xlsx extension', () => {
    expect(resolveMime(samples.xlsx, 'notes.XLSX')).toBe(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    expect(resolveMime(samples.xlsx, 'archive.zip')).toBeNull();
  });
});
