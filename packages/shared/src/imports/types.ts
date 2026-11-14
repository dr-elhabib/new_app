import type { z } from 'zod';

export interface ImportColumn {
  key: string;
  headers: string[];
  required: boolean;
}

export interface ImportDefinition<Row> {
  kind: string;
  columns: ImportColumn[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rowSchema: z.ZodType<Row, z.ZodTypeDef, any>;
  extractDynamic?(
    row: string[],
    match: HeaderMatch,
    headerRow: string[],
    options?: unknown,
  ): Record<string, unknown>;
}

export interface RowIssue {
  row: number; // 1-based sheet row
  column?: string;
  code: string;
  value?: string;
  candidates?: unknown[];
}

export interface HeaderMatch {
  rowIndex: number; // 0-based index in grid
  columnIndex: Record<string, number>; // key -> 0-based col index
  missing: string[]; // keys of missing required columns
  unknown: string[]; // cell labels on header row that didn't match any column
}

export interface ImportReport<Row = unknown> {
  kind: string;
  fileId: number;
  headerRow: number; // 1-based row number
  totalRows: number;
  validRows: number;
  issues: RowIssue[];
  skippedRows: number[];
  unknownHeaders: string[];
  preview: Row[];
  canCommit: boolean;
}
