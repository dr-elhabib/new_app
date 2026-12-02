'use client';

import { useCallback, useState } from 'react';
import type { BatchGradeInput, GradeGridRow, GradeGridSubject, GradeTerm } from '@oriachad/shared';
import {
  computeSubjectAverage,
  type DirtyAverageEntry,
  type DirtyMarkEntry,
  markKey,
  parseGradeInput,
  resolveEffectiveMark,
  resolveRowAverage,
} from './grid-averages';

/** Unsaved edits of the grade grid: marks and official averages typed but not yet saved. */
export function useGradeEdits() {
  const [dirtyMarks, setDirtyMarks] = useState<Map<string, DirtyMarkEntry>>(new Map());
  const [dirtyAverages, setDirtyAverages] = useState<Map<number, DirtyAverageEntry>>(new Map());

  const onCellChange = (studentId: number, subjectCode: string, raw: string) => {
    const parsed = parseGradeInput(raw);
    if (!parsed) return;
    setDirtyMarks((prev) =>
      new Map(prev).set(markKey(studentId, subjectCode), { studentId, subjectCode, ...parsed, rawInput: raw }),
    );
  };

  /** On leaving a cell, forget the raw typing (`12.`) and keep the parsed value. */
  const onCellBlur = (studentId: number, subjectCode: string) => {
    const key = markKey(studentId, subjectCode);
    setDirtyMarks((prev) => {
      const entry = prev.get(key);
      if (!entry || entry.rawInput === undefined) return prev;
      const { rawInput: _typed, ...parsed } = entry;
      return new Map(prev).set(key, parsed);
    });
  };

  const onAverageChange = (studentId: number, raw: string) => {
    const parsed = parseGradeInput(raw, { allowAbsent: false });
    if (!parsed) return;
    setDirtyAverages((prev) => new Map(prev).set(studentId, { value: parsed.mark, rawInput: raw }));
  };

  const onAverageBlur = (studentId: number) => {
    setDirtyAverages((prev) => {
      const entry = prev.get(studentId);
      if (!entry || entry.rawInput === undefined) return prev;
      return new Map(prev).set(studentId, { value: entry.value });
    });
  };

  const cellValue = useCallback(
    (row: GradeGridRow, subjectCode: string): string => {
      const dirty = dirtyMarks.get(markKey(row.studentId, subjectCode));
      if (dirty) {
        if (dirty.rawInput !== undefined) return dirty.rawInput;
        if (dirty.isAbsent) return 'غ';
        return dirty.mark !== null ? String(dirty.mark) : '';
      }
      const val = row.marks[subjectCode];
      if (val === 'ABS') return 'غ';
      return val !== null && val !== undefined ? String(val) : '';
    },
    [dirtyMarks],
  );

  const averageInput = (row: GradeGridRow): string => {
    const dirty = dirtyAverages.get(row.studentId);
    if (dirty) return dirty.rawInput ?? (dirty.value !== null ? String(dirty.value) : '');
    return row.average ? String(row.average.value) : '';
  };

  /** The request body for `PUT /grades/batch`. */
  const batch = (term: GradeTerm): BatchGradeInput => ({
    term,
    changes: Array.from(dirtyMarks.values(), ({ studentId, subjectCode, mark, isAbsent }) => ({
      studentId,
      subjectCode,
      mark,
      isAbsent,
    })),
    averages: Array.from(dirtyAverages, ([studentId, { value }]) => ({ studentId, value })),
  });

  const reset = useCallback(() => {
    setDirtyMarks(new Map());
    setDirtyAverages(new Map());
  }, []);

  return {
    dirtyCount: dirtyMarks.size + dirtyAverages.size,
    isCellDirty: (studentId: number, subjectCode: string) => dirtyMarks.has(markKey(studentId, subjectCode)),
    isAverageDirty: (studentId: number) => dirtyAverages.has(studentId),
    cellValue,
    averageInput,
    effectiveMark: (row: GradeGridRow, subjectCode: string) => resolveEffectiveMark(row, subjectCode, dirtyMarks),
    resolvedAverage: (row: GradeGridRow, subjects: GradeGridSubject[]) =>
      resolveRowAverage(row, subjects, dirtyMarks, dirtyAverages),
    subjectAverage: (rows: GradeGridRow[], subjectCode: string) => computeSubjectAverage(rows, subjectCode, dirtyMarks),
    onCellChange,
    onCellBlur,
    onAverageChange,
    onAverageBlur,
    batch,
    reset,
  };
}

export type GradeEdits = ReturnType<typeof useGradeEdits>;
