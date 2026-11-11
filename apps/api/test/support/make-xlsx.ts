import ExcelJS from 'exceljs';

export interface MakeXlsxOptions {
  merges?: string[];
}

/** Helper to generate in-memory Excel files for import tests without storing binary files in git. */
export async function makeXlsx(
  rows: unknown[][],
  opts?: MakeXlsxOptions,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Sheet1');

  for (const row of rows) {
    sheet.addRow(row);
  }

  if (opts?.merges) {
    for (const merge of opts.merges) {
      sheet.mergeCells(merge);
    }
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
