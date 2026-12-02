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
