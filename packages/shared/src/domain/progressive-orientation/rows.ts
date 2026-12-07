import { computeStudentMetrics, progressiveWishWindow } from './metrics';
import type {
  ProgressiveEvaluatedStudent,
  ProgressiveOrientationInput,
  ProgressiveStudentRow,
  ProgressiveWishChange,
} from './types';

export function buildProgressiveRows(input: ProgressiveOrientationInput): {
  students: ProgressiveStudentRow[];
  departures: Array<{ studentId: number; nameAr: string; classCode: string }>;
  warnings: string[];
} {
  const window = progressiveWishWindow(input);
  const warnings: string[] = [];

  const prevByStudent = new Map<number, ProgressiveEvaluatedStudent>();
  if (input.station === 'T1T2' && input.previous) {
    for (const r of input.previous.students) {
      prevByStudent.set(r.studentId, r);
    }
  }

  const changesByStudent = new Map<number, ProgressiveWishChange[]>();
  for (const c of input.desireChanges) {
    const list = changesByStudent.get(c.studentId) ?? [];
    list.push(c);
    changesByStudent.set(c.studentId, list);
  }
  for (const list of changesByStudent.values()) {
    list.sort((a, b) => a.changedAt.localeCompare(b.changedAt) || a.id - b.id);
  }

  const currentIds = new Set(input.current.students.map((s) => s.studentId));
  const departures: Array<{ studentId: number; nameAr: string; classCode: string }> = [];
  if (input.station === 'T1T2' && input.previous) {
    for (const prev of input.previous.students) {
      if (!currentIds.has(prev.studentId)) {
        departures.push({
          studentId: prev.studentId,
          nameAr: prev.nameAr,
          classCode: prev.classCode,
        });
      }
    }
    departures.sort(
      (a, b) =>
        a.classCode.localeCompare(b.classCode, 'ar') ||
        a.nameAr.localeCompare(b.nameAr, 'ar') ||
        a.studentId - b.studentId,
    );
  }

  const students: ProgressiveStudentRow[] = input.current.students.map((cur) => {
    const prevRow = prevByStudent.get(cur.studentId) ?? null;
    const prevView = prevRow ? prevRow.point : null;
    const curView = cur.point;
    const arrival = input.station === 'T1T2' && input.previous !== null && prevRow === null;

    const allChanges = changesByStudent.get(cur.studentId) ?? [];
    const laterWishChanges = allChanges.filter((c) => c.changedAt > window.until);
    const wishChanges = window.inverted
      ? []
      : allChanges.filter((c) => {
          if (c.changedAt > window.until) return false;
          if (input.station === 'T1') return c.before.length > 0;
          return window.from === null || c.changedAt >= window.from;
        });

    const metrics = computeStudentMetrics({
      levelCode: cur.levelCode,
      sourceStreamCode: cur.sourceStreamCode,
      current: curView,
      previous: prevView,
      currentOptions: input.current.options,
      wishChanges,
    });

    return {
      studentId: cur.studentId,
      nameAr: cur.nameAr,
      classId: cur.classId,
      classCode: cur.classCode,
      levelCode: cur.levelCode,
      sourceStreamCode: cur.sourceStreamCode,
      current: curView,
      previous: prevView,
      arrival,
      wishChanges,
      laterWishChanges,
      metrics,
    };
  });

  students.sort(
    (a, b) =>
      a.classCode.localeCompare(b.classCode, 'ar') ||
      a.nameAr.localeCompare(b.nameAr, 'ar') ||
      a.studentId - b.studentId,
  );

  return { students, departures, warnings };
}
