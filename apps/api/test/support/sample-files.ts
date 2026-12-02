/** Tiny files with real signatures, built in code so the repo holds no binary fixtures. */
export const samples = {
  pdf: Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'latin1'),
  png: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d]),
  jpg: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46]),
  /** A ZIP local-file header is enough for sniffing; real workbooks come from makeXlsx(). */
  xlsx: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0, 0, 0]),
  fakePdf: Buffer.from('just text pretending to be a pdf', 'utf8'),
  /** A complete 1×1 PNG that image decoders accept (`png` above is only a signature). */
  pngImage: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    'base64',
  ),
};
