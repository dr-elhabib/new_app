import { normalizeArabic } from '../text/normalize';
import type { HeaderMatch, ImportColumn, ImportDefinition, RowIssue } from './types';

/**
 * Scan the first `scanRows` of an Excel grid to find the header row.
 * The best row matches the most columns (comparing normalizeArabic values).
 * Ties go to the earliest row.
 * Returns null if any required column is missing.
 */
export function locateHeader(
  grid: string[][],
  columns: ImportColumn[],
  scanRows = 15,
): HeaderMatch | null {
  const maxScan = Math.min(grid.length, scanRows);
  let bestMatch: HeaderMatch | null = null;
  let bestScore = -1;

  for (let r = 0; r < maxScan; r++) {
    const row = grid[r] ?? [];
    const normRow = row.map((cell) => normalizeArabic(cell));

    const columnIndex: Record<string, number> = {};
    const matchedCols = new Set<string>();
    const matchedCells = new Set<number>();

    for (const col of columns) {
      const normHeaders = col.headers.map((h) => normalizeArabic(h));
      for (let c = 0; c < normRow.length; c++) {
        if (matchedCells.has(c)) continue;
        const cell = normRow[c];
        if (cell && normHeaders.includes(cell)) {
          columnIndex[col.key] = c;
          matchedCols.add(col.key);
          matchedCells.add(c);
          break;
        }
      }
    }

    const missingRequired = columns
      .filter((col) => col.required && !matchedCols.has(col.key))
      .map((col) => col.key);

    const unknown: string[] = [];
    for (let c = 0; c < row.length; c++) {
      const cellVal = row[c];
      if (!matchedCells.has(c) && cellVal && cellVal.trim() !== '') {
        unknown.push(cellVal.trim());
      }
    }

    const score = matchedCols.size;

    // Pick highest score; ties go to earlier row
    if (score > bestScore) {
      bestScore = score;
      bestMatch = {
        rowIndex: r,
        columnIndex,
        missing: missingRequired,
        unknown,
      };
    }
  }

  if (!bestMatch || bestMatch.missing.length > 0 || bestScore === 0) {
    return null;
  }

  return bestMatch;
}

const SUMMARY_ROW_STARTS = new Set(
  [
    'معدلات المواد',
    'معدل المواد',
    'المعدل العام',
    'معدل الفصل',
    'المجموع',
    'النسبة المئوية',
    'نسبة النجاح',
    'عدد الناجحين',
    'عدد الراسبين',
  ].map((s) => normalizeArabic(s)),
);

/**
 * Returns true if a row begins with a summary or footer label (e.g. subject averages).
 */
export function isSummaryRow(row: string[]): boolean {
  for (const cell of row) {
    if (!cell || cell.trim() === '') continue;
    const norm = normalizeArabic(cell.trim());
    if (
      SUMMARY_ROW_STARTS.has(norm) ||
      norm.startsWith('معدلات المواد') ||
      norm.startsWith('معدل المواد') ||
      norm.startsWith('المعدل العام')
    ) {
      return true;
    }
    break; // Only check the first non-empty cell in the row
  }
  return false;
}

/**
 * Check rows against the import definition schema.
 * Rows where every mapped cell is empty are ignored (trailing rows).
 */
export function checkRows<Row, Options = unknown>(
  grid: string[][],
  match: HeaderMatch,
  def: ImportDefinition<Row>,
  options?: Options,
): { rows: Array<{ row: number; value: Row }>; issues: RowIssue[] } {
  const resultRows: Array<{ row: number; value: Row }> = [];
  const issues: RowIssue[] = [];

  for (let r = match.rowIndex + 1; r < grid.length; r++) {
    const rowNum = r + 1; // 1-based sheet row

    // Ignore summary footer rows (e.g. subject averages)
    if (isSummaryRow(grid[r] ?? [])) continue;

    const rawData: Record<string, unknown> = {};
    let allEmpty = true;

    for (const col of def.columns) {
      const colIdx = match.columnIndex[col.key];
      const val = colIdx !== undefined ? grid[r]?.[colIdx] : undefined;
      rawData[col.key] = val;
      if (val !== undefined && String(val).trim() !== '') {
        allEmpty = false;
      }
    }

    if (def.extractDynamic) {
      const dynamic = def.extractDynamic(grid[r] ?? [], match, grid[match.rowIndex] ?? [], options);
      Object.assign(rawData, dynamic);
      if (Object.keys(dynamic).length > 0) {
        allEmpty = false;
      }
    }

    // Ignore trailing empty rows
    if (allEmpty) continue;

    const parsed = def.rowSchema.safeParse(rawData);
    if (parsed.success) {
      resultRows.push({ row: rowNum, value: parsed.data });
    } else {
      for (const issue of parsed.error.issues) {
        const colKey = String(issue.path[0] ?? '');
        issues.push({
          row: rowNum,
          column: colKey || undefined,
          code: issue.message || issue.code,
          value: colKey ? String(rawData[colKey] ?? '') : undefined,
        });
      }
    }
  }

  return { rows: resultRows, issues };
}
