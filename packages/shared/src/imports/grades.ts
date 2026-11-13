import { z } from 'zod';
import { normalizeArabic } from '../text/normalize';
import { parseDecimal, parseExcelDate } from '../text/parse';
import type { ImportColumn } from './types';

export const gradeFixedColumns: ImportColumn[] = [
  {
    key: 'matricule',
    headers: ['رقم التعريف', 'رقم التسجيل', 'رقم التلميذ', 'الرقم المدرسي', 'matricule', 'id'],
    required: false,
  },
  {
    key: 'fullName',
    headers: [
      'اللقب والاسم',
      'الاسم واللقب',
      'اسم ولقب التلميذ',
      'اسم التلميذ',
      'التلميذ',
      'nom et prenom',
      'nom',
    ],
    required: true,
  },
  {
    key: 'birthDate',
    headers: ['تاريخ الميلاد', 'تاريخ الازدياد', 'الميلاد', 'date de naissance'],
    required: true,
  },
  {
    key: 'repeating',
    headers: ['معيد', 'الإعادة', 'الاعادة', 'صفة التلميذ', 'redoublant'],
    required: false,
  },
];

export const gradeImportOptionsSchema = z.object({
  term: z.enum(['T1', 'T2', 'T3', 'ANNUAL']),
  classCode: z.string().min(1, 'MISSING_CLASS_CODE'),
});

export type GradeImportOptions = z.infer<typeof gradeImportOptionsSchema>;

export interface GradeMarkParsed {
  mark: number | null;
  isAbsent: boolean;
  error?: 'MARK_OUT_OF_RANGE' | 'INVALID_MARK';
}

export function parseGradeMark(v: unknown): GradeMarkParsed {
  if (v === null || v === undefined || (typeof v === 'string' && v.trim() === '')) {
    return { mark: null, isAbsent: false };
  }

  if (typeof v === 'string') {
    const s = normalizeArabic(v.trim()).toLowerCase();
    if (
      s === 'غ' ||
      s === 'غائب' ||
      s === 'غايب' ||
      s === 'غائبة' ||
      s === 'غايبة' ||
      s.startsWith('غايب') ||
      s.startsWith('غائب') ||
      s === 'abs' ||
      s === 'absent'
    ) {
      return { mark: null, isAbsent: true };
    }
  }

  const num = parseDecimal(v);
  if (num === null) {
    return { mark: null, isAbsent: false };
  }

  if (Number.isNaN(num)) {
    return { mark: null, isAbsent: false, error: 'INVALID_MARK' };
  }

  if (num < 0 || num > 20) {
    return { mark: num, isAbsent: false, error: 'MARK_OUT_OF_RANGE' };
  }

  return { mark: num, isAbsent: false };
}

export function extractSubjectColumns(
  headerRow: string[],
  columnIndex: Record<string, number>,
): Array<{ colIndex: number; header: string }> {
  const matchedCols = new Set(Object.values(columnIndex));
  const subjects: Array<{ colIndex: number; header: string }> = [];

  for (let c = 0; c < headerRow.length; c++) {
    if (matchedCols.has(c)) continue;
    const cell = headerRow[c];
    if (cell && cell.trim() !== '') {
      subjects.push({ colIndex: c, header: cell.trim() });
    }
  }

  return subjects;
}

export const gradeRowSchema = z.object({
  matricule: z.preprocess((v) => {
    if (v === null || v === undefined || String(v).trim() === '') return null;
    return String(v).trim();
  }, z.string().nullable().optional().default(null)),
  fullName: z.preprocess((v) => String(v ?? '').trim(), z.string().min(1, 'MISSING_NAME')),
  birthDate: z.preprocess(
    (v) => parseExcelDate(v),
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'INVALID_DATE'),
  ),
  repeating: z.preprocess((v) => {
    if (v === true || v === false) return v;
    if (typeof v === 'number') return v === 1;
    if (typeof v === 'string') {
      const s = normalizeArabic(v.trim());
      if (s === 'نعم' || s === '1' || s.toLowerCase() === 'x' || s.toLowerCase() === 'oui')
        return true;
      if (s === 'لا' || s === '0' || s.toLowerCase() === 'non' || s === '') return false;
    }
    return false;
  }, z.boolean().default(false)),
  marks: z
    .record(
      z.object({
        mark: z.number().nullable(),
        isAbsent: z.boolean(),
        raw: z.unknown().optional(),
      }),
    )
    .default({}),
});

export type GradeImportRow = z.infer<typeof gradeRowSchema>;

export function extractGradeRowDynamic(
  row: string[],
  match: import('./types').HeaderMatch,
  headerRow: string[],
): { marks: Record<string, { mark: number | null; isAbsent: boolean; raw?: unknown }> } {
  const subjectCols = extractSubjectColumns(headerRow, match.columnIndex);
  const marks: Record<string, { mark: number | null; isAbsent: boolean; raw?: unknown }> = {};
  for (const sub of subjectCols) {
    const val = row[sub.colIndex];
    const parsed = parseGradeMark(val);
    marks[sub.header] = { ...parsed, raw: val };
  }
  return { marks };
}

export const gradeImportDef: import('./types').ImportDefinition<GradeImportRow> = {
  kind: 'GRADES',
  columns: gradeFixedColumns,
  rowSchema: gradeRowSchema,
  extractDynamic: extractGradeRowDynamic,
};
