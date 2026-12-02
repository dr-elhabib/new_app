import {
  type GradeGridRow,
  type GradeGridSubject,
  type ResolvedTermAverage,
  resolveTermAverage,
  type StoredTermAverage,
  weightedTermAverage,
} from '@oriachad/shared';

/** A mark typed in the grid and not saved yet. */
export interface DirtyMarkEntry {
  studentId: number;
  subjectCode: string;
  mark: number | null;
  isAbsent: boolean;
  /** Preserves in-progress typing such as `12.` before blur. */
  rawInput?: string;
}

/** An official term average typed in the grid and not saved yet; `value: null` clears it. */
export interface DirtyAverageEntry {
  value: number | null;
  rawInput?: string;
}

export const markKey = (studentId: number, subjectCode: string) => `${studentId}-${subjectCode}`;

const PARTIAL_DECIMAL_RE = /^\d{0,2}([.,]\d{0,2})?$/;

/**
 * Reads what the adviser typed in a mark or average cell: a mark /20 (comma or dot,
 * partial decimals like `12.` allowed while typing), empty or `--` to clear, and
 * `غ` / `abs` for an absence where allowed. `null` means "ignore this keystroke".
 */
export function parseGradeInput(
  raw: string,
  opts: { allowAbsent?: boolean } = {},
): { mark: number | null; isAbsent: boolean } | null {
  const clean = raw.trim();
  if (clean === 'غ' || clean.toLowerCase() === 'abs') {
    return opts.allowAbsent === false ? null : { mark: null, isAbsent: true };
  }
  if (clean === '' || clean === '--') return { mark: null, isAbsent: false };
  if (!PARTIAL_DECIMAL_RE.test(clean)) return null;
  const num = Number(clean.replace(',', '.'));
  if (Number.isNaN(num) || num < 0 || num > 20) return null;
  return { mark: num, isAbsent: false };
}

export function resolveEffectiveMark(
  row: GradeGridRow,
  subCode: string,
  dirtyMarks: Map<string, DirtyMarkEntry>,
): { mark: number | null; isAbsent: boolean } {
  const dirty = dirtyMarks.get(markKey(row.studentId, subCode));
  if (dirty) return { mark: dirty.mark, isAbsent: dirty.isAbsent };
  const val = row.marks[subCode];
  if (val === 'ABS') return { mark: null, isAbsent: true };
  if (typeof val === 'number' && !Number.isNaN(val)) return { mark: val, isAbsent: false };
  return { mark: null, isAbsent: false };
}

function storedAverageOf(
  row: GradeGridRow,
  dirtyAverages: Map<number, DirtyAverageEntry>,
): StoredTermAverage | null {
  const dirty = dirtyAverages.get(row.studentId);
  if (dirty) return dirty.value !== null ? { value: dirty.value, source: 'MANUAL' } : null;
  return row.average ?? null;
}

/** The student's term average: the official one if any, else the one computed from the marks. */
export function resolveRowAverage(
  row: GradeGridRow,
  subjects: GradeGridSubject[],
  dirtyMarks: Map<string, DirtyMarkEntry>,
  dirtyAverages: Map<number, DirtyAverageEntry>,
): ResolvedTermAverage {
  const marks: Record<string, number | null> = {};
  for (const sub of subjects) {
    const { mark, isAbsent } = resolveEffectiveMark(row, sub.code, dirtyMarks);
    marks[sub.code] = isAbsent ? null : mark;
  }
  return resolveTermAverage(storedAverageOf(row, dirtyAverages), weightedTermAverage(subjects, marks));
}

/** The class mean of one subject over the students who have a mark; a missing mark is not 0. */
export function computeSubjectAverage(
  rows: GradeGridRow[],
  subCode: string,
  dirtyMarks: Map<string, DirtyMarkEntry>,
): number | null {
  const present: number[] = [];
  for (const row of rows) {
    const { mark, isAbsent } = resolveEffectiveMark(row, subCode, dirtyMarks);
    if (!isAbsent && mark !== null) present.push(mark);
  }
  return present.length === 0 ? null : present.reduce((a, b) => a + b, 0) / present.length;
}
