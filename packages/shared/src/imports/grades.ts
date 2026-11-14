import { z } from 'zod';
import { normalizeArabic } from '../text/normalize';
import { parseDecimal, parseExcelDate } from '../text/parse';
import type { ImportColumn } from './types';

export const gradeFixedColumns: ImportColumn[] = [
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

/**
 * Alias value that means "this column is not a subject; leave it out". An adviser
 * sets it from the import screen for any extra column of the sheet.
 */
export const GRADE_IGNORE_COLUMN = '__IGNORE__';

/** Columns Ministry sheets carry next to the subjects that are never subjects (compared after Arabic normalisation). */
const NON_SUBJECT_HEADERS = new Set(
  [
    'المعدل',
    'المعدل العام',
    'معدل الفصل',
    'معدل الفصل الاول',
    'معدل الفصل الثاني',
    'معدل الفصل الثالث',
    'معدل الفصل 1',
    'معدل الفصل 2',
    'معدل الفصل 3',
    'معدل 1',
    'معدل 2',
    'معدل 3',
    'المعدل 1',
    'المعدل 2',
    'المعدل 3',
    'معدل ف 1',
    'معدل ف 2',
    'معدل ف 3',
    'معدل ت 1',
    'معدل ت 2',
    'معدل ت 3',
    'المعدل السنوي',
    'مجموع',
    'المجموع',
    'الترتيب',
    'الرتبة',
    'الرقم',
    'رقم',
    'رقم التعريف',
    'رقم التسجيل',
    'رقم التلميذ',
    'الرقم المدرسي',
    'ملاحظة',
    'ملاحظات',
    'الملاحظة',
    'الملاحظات',
    'التقدير',
    'القرار',
    'الجنس',
    'القسم',
    'moy',
    'moyenne',
    'rang',
    'obs',
    'observation',
    'observations',
    'n°',
    'no',
  ].map((h) => normalizeArabic(h)),
);

/**
 * Extracts term code ('T1', 'T2', or 'T3') from an Arabic or Latin term indicator in a header string.
 * e.g. "الرياضيات ف 1" -> "T1", "فصل 2" -> "T2", "t3" -> "T3".
 */
export function parseHeaderTerm(header: string): 'T1' | 'T2' | 'T3' | null {
  const norm = normalizeArabic(header);
  const m = norm.match(/(?:^|\s)(?:ف|فصل|الفصل|t|trimestre)\s*([1-3])(?:\s|$)/i);
  if (m) {
    return `T${m[1]}` as 'T1' | 'T2' | 'T3';
  }
  return null;
}

export function extractSubjectColumns(
  headerRow: string[],
  columnIndex: Record<string, number>,
  targetTerm?: string,
): Array<{ colIndex: number; header: string }> {
  const matchedCols = new Set(Object.values(columnIndex));
  const subjects: Array<{ colIndex: number; header: string }> = [];

  for (let c = 0; c < headerRow.length; c++) {
    if (matchedCols.has(c)) continue;
    const cell = headerRow[c];
    if (cell && cell.trim() !== '' && !NON_SUBJECT_HEADERS.has(normalizeArabic(cell))) {
      const header = cell.trim();
      if (targetTerm && (targetTerm === 'T1' || targetTerm === 'T2' || targetTerm === 'T3')) {
        const headerTerm = parseHeaderTerm(header);
        if (headerTerm !== null && headerTerm !== targetTerm) {
          continue;
        }
      }
      subjects.push({ colIndex: c, header });
    }
  }

  return subjects;
}

export const gradeRowSchema = z.object({
  fullName: z.preprocess((v) => String(v ?? '').trim(), z.string().min(1, 'MISSING_NAME')),
  birthDate: z.preprocess(
    // A missing date must fail the regex (INVALID_DATE), not the type check ("Expected string").
    (v) => parseExcelDate(v) ?? '',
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
        // Must be part of the schema: zod drops unknown keys, which hid bad marks from the check.
        error: z.enum(['MARK_OUT_OF_RANGE', 'INVALID_MARK']).optional(),
      }),
    )
    .default({}),
});

export type GradeImportRow = z.infer<typeof gradeRowSchema>;

export function extractGradeRowDynamic(
  row: string[],
  match: import('./types').HeaderMatch,
  headerRow: string[],
  options?: unknown,
): { marks: Record<string, { mark: number | null; isAbsent: boolean; raw?: unknown; error?: 'MARK_OUT_OF_RANGE' | 'INVALID_MARK' }> } {
  const targetTerm = (options as { term?: string } | undefined)?.term;
  const subjectCols = extractSubjectColumns(headerRow, match.columnIndex, targetTerm);
  const marks: Record<string, { mark: number | null; isAbsent: boolean; raw?: unknown; error?: 'MARK_OUT_OF_RANGE' | 'INVALID_MARK' }> = {};
  let anyCell = false;
  for (const sub of subjectCols) {
    const val = row[sub.colIndex];
    if (val !== undefined && val !== null && String(val).trim() !== '') anyCell = true;
    const parsed = parseGradeMark(val);
    marks[sub.header] = { ...parsed, raw: val };
  }
  // No mark cell filled: return nothing, so a blank sheet row is recognised as empty.
  return anyCell ? { marks } : ({} as { marks: typeof marks });
}

export const gradeImportDef: import('./types').ImportDefinition<GradeImportRow> = {
  kind: 'GRADES',
  columns: gradeFixedColumns,
  rowSchema: gradeRowSchema,
  extractDynamic: extractGradeRowDynamic,
};
