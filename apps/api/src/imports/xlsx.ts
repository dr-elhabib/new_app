import { cellText } from '@oriachad/shared';
import ExcelJS from 'exceljs';

/**
 * Read the first worksheet from an Excel workbook buffer into a 2D array of string cells.
 * Resolves merged cells to the master cell's value and flattens formatting via cellText.
 */
export async function readGrid(buffer: Buffer): Promise<string[][]> {
  const workbook = new ExcelJS.Workbook();
  // ExcelJS xlsx.load takes Buffer or Uint8Array
  await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
  const worksheet = workbook.worksheets[0];
  if (!worksheet) return [];

  const rowCount = worksheet.rowCount;
  const colCount = worksheet.columnCount;
  const grid: string[][] = [];

  for (let r = 1; r <= rowCount; r++) {
    const row = worksheet.getRow(r);
    const rowValues: string[] = [];
    for (let c = 1; c <= colCount; c++) {
      const cell = row.getCell(c);
      const masterCell = cell.isMerged ? cell.master : cell;
      rowValues.push(cellText(masterCell.value));
    }
    grid.push(rowValues);
  }

  return grid;
}
