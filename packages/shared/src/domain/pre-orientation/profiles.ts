import type { OrientationStation } from '../../schemas/pre-orientation';
import { resolveTermAverage, weightedTermAverage } from '../term-average';
import type { PreOrientationProfile, PreOrientationStudent } from './types';

const isNum = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v);

/** Age reference date: 31 December of the school year's first calendar year. */
export function ageReferenceDateForSchoolYear(startYear: number): string {
  return `${startYear}-12-31`;
}

/** Pure age calculation in completed years at `referenceDate` (`YYYY-MM-DD`). */
export function computeAgeAtReferenceDate(birthDate: string, referenceDate: string): number {
  const [bY, bM, bD] = birthDate.split('-').map((p) => parseInt(p, 10));
  const [rY, rM, rD] = referenceDate.split('-').map((p) => parseInt(p, 10));
  if (!bY || !bM || !bD || !rY || !rM || !rD) return 0;
  let age = rY - bY;
  if (rM < bM || (rM === bM && rD < bD)) age -= 1;
  return Math.max(0, age);
}

/** Subject marks for the given station: T1 mark, or mean of T1 and T2 (null if either is missing). */
export function stationSubjectMarks(
  student: PreOrientationStudent,
  station: OrientationStation,
): Record<string, number | null> {
  const t1 = student.marks.T1 ?? {};
  if (station === 'T1') {
    const out: Record<string, number | null> = {};
    for (const [code, val] of Object.entries(t1)) {
      out[code] = isNum(val) ? val : null;
    }
    return out;
  }
  const t2 = student.marks.T2 ?? {};
  const codes = new Set([...Object.keys(t1), ...Object.keys(t2)]);
  const out: Record<string, number | null> = {};
  for (const code of codes) {
    const m1 = t1[code];
    const m2 = t2[code];
    out[code] = isNum(m1) && isNum(m2) ? (m1 + m2) / 2 : null;
  }
  return out;
}

/** General average for the station: resolved T1, or mean of resolved T1 and T2 (null if either is missing). */
export function stationGeneralAverage(
  student: PreOrientationStudent,
  station: OrientationStation,
  curriculum: ReadonlyArray<{ code: string; coefficient: number }>,
): number | null {
  const r1 = resolveTermAverage(
    student.storedAverages.T1 ?? null,
    weightedTermAverage(curriculum, student.marks.T1 ?? {}),
  ).value;
  if (station === 'T1') return r1;
  const r2 = resolveTermAverage(
    student.storedAverages.T2 ?? null,
    weightedTermAverage(curriculum, student.marks.T2 ?? {}),
  ).value;
  return isNum(r1) && isNum(r2) ? (r1 + r2) / 2 : null;
}

/** Weighted profile average over profile subjects; requires `complete === true`. */
export function computeProfileAverage(
  profile: PreOrientationProfile,
  marks: Readonly<Record<string, number | null>>,
): { value: number | null; missingSubjects: string[] } {
  const res = weightedTermAverage(
    profile.subjects.map((s) => ({ code: s.subjectCode, coefficient: s.coefficient })),
    marks,
  );
  if (!res.complete || res.value === null) {
    return { value: null, missingSubjects: res.missingSubjects };
  }
  return { value: res.value, missingSubjects: [] };
}

/** Rank non-null stream profile averages descending (1 = highest; ties share the same rank). */
export function computeProfileRanks(
  profileAverages: Readonly<Record<number, number | null>>,
): Record<number, number | null> {
  const entries = Object.entries(profileAverages)
    .filter(([, val]) => isNum(val))
    .map(([id, val]) => ({ id: Number(id), val: val as number }))
    .sort((a, b) => b.val - a.val || a.id - b.id);

  const ranks: Record<number, number | null> = {};
  for (const id of Object.keys(profileAverages)) ranks[Number(id)] = null;

  let currentRank = 0;
  let lastVal: number | null = null;
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i]!;
    if (lastVal === null || Math.abs(entry.val - lastVal) > 1e-9) {
      currentRank = i + 1;
      lastVal = entry.val;
    }
    ranks[entry.id] = currentRank;
  }
  return ranks;
}
