import type {
  ProgressiveBelowThresholdSubject,
  ProgressiveCurriculumItem,
  ProgressiveEvaluatedStudent,
  ProgressiveOption,
  ProgressivePoint,
  ProgressivePointView,
  ProgressiveProfile,
  ProgressiveStation,
  ProgressiveStationInput,
  ProgressiveStudentInput,
  ProgressiveStudentStatus,
  ProgressiveWishCompatibility,
  ProgressiveWishEvaluation,
} from './types';

const DEFAULT_ADMISSION_AVERAGE = 10;
const DEFAULT_MAX_AGE = 18;
const DEFAULT_MAX_REPEATS = 2;

const round2 = (n: number): number => Math.round(n * 100) / 100;
const levelStreamKey = (levelCode: string, sourceStreamCode: string | null): string =>
  `${levelCode}|${sourceStreamCode ?? ''}`;

function computeAgeAtEndOfStartYear(birthDate: string, startYear: number): number | null {
  if (!birthDate) return null;
  const parts = birthDate.split('-').map(Number);
  const y = parts[0];
  const m = parts[1];
  const d = parts[2];
  if (parts.length !== 3 || y === undefined || m === undefined || d === undefined) return null;
  if (Number.isNaN(y) || Number.isNaN(m) || Number.isNaN(d)) return null;
  let age = startYear - y;
  if (m > 12 || (m === 12 && d > 31)) age -= 1;
  return age;
}

function stationSubjectMarks(
  student: ProgressiveStudentInput,
  station: ProgressiveStation,
): Record<string, number | null> {
  const t1 = student.marks.T1 ?? {};
  if (station === 'T1') return { ...t1 };
  const t2 = student.marks.T2 ?? {};
  const codes = new Set([...Object.keys(t1), ...Object.keys(t2)]);
  const out: Record<string, number | null> = {};
  for (const code of codes) {
    const m1 = t1[code];
    const m2 = t2[code];
    if (typeof m1 === 'number' && typeof m2 === 'number') {
      out[code] = round2((m1 + m2) / 2);
    } else if (typeof m1 === 'number') {
      out[code] = m1;
    } else if (typeof m2 === 'number') {
      out[code] = m2;
    } else {
      out[code] = null;
    }
  }
  return out;
}

function weightedAverage(
  marks: Record<string, number | null>,
  items: ReadonlyArray<{ subjectCode: string; coefficient: number }>,
): number | null {
  let num = 0;
  let den = 0;
  for (const item of items) {
    const m = marks[item.subjectCode];
    if (typeof m !== 'number' || item.coefficient <= 0) return null;
    num += m * item.coefficient;
    den += item.coefficient;
  }
  return den > 0 ? round2(num / den) : null;
}

function stationGeneralAverage(
  student: ProgressiveStudentInput,
  station: ProgressiveStation,
  curriculum: ProgressiveCurriculumItem[],
): number | null {
  if (station === 'T1') {
    const stored = student.storedAverages.T1?.average;
    if (typeof stored === 'number') return round2(stored);
    return weightedAverage(
      student.marks.T1 ?? {},
      curriculum.map((c) => ({ subjectCode: c.code, coefficient: c.coefficient })),
    );
  }
  const a1 = student.storedAverages.T1?.average;
  const a2 = student.storedAverages.T2?.average;
  if (typeof a1 === 'number' && typeof a2 === 'number') {
    return round2((a1 + a2) / 2);
  }
  if (typeof a2 === 'number') return round2(a2);
  return weightedAverage(
    stationSubjectMarks(student, 'T1T2'),
    curriculum.map((c) => ({ subjectCode: c.code, coefficient: c.coefficient })),
  );
}

function computeProfileAverage(
  marks: Record<string, number | null>,
  profile: ProgressiveProfile,
  subjectNamesAr: Record<string, string>,
): { average: number | null; missingSubjects: string[] } {
  const missingSubjects: string[] = [];
  let num = 0;
  let den = 0;
  for (const subj of profile.subjects) {
    const m = marks[subj.subjectCode];
    if (typeof m !== 'number') {
      missingSubjects.push(subjectNamesAr[subj.subjectCode] ?? subj.subjectCode);
      continue;
    }
    if (subj.coefficient > 0) {
      num += m * subj.coefficient;
      den += subj.coefficient;
    }
  }
  if (missingSubjects.length > 0 || den === 0) {
    return { average: null, missingSubjects };
  }
  return { average: round2(num / den), missingSubjects: [] };
}

function classifyStatus(params: {
  student: ProgressiveStudentInput;
  generalAverage: number | null;
  ageAtReference: number | null;
  admissionAverage: number;
  maxAge: number;
  maxRepeats: number;
}): ProgressiveStudentStatus {
  const { student, generalAverage, ageAtReference, admissionAverage, maxAge, maxRepeats } = params;
  if (generalAverage === null) return 'INCOMPLETE';
  if (generalAverage < admissionAverage) {
    const overAge = ageAtReference !== null && ageAtReference >= maxAge;
    const overRepeat = student.repeatCount >= maxRepeats;
    return overAge || overRepeat ? 'EXPECTED_LEAVE' : 'EXPECTED_REPEAT';
  }
  if (student.wishes.length === 0) return 'NO_WISHES';
  return 'CANDIDATE';
}

function evaluateWishCompatibility(params: {
  optionType: ProgressiveWishEvaluation['optionType'];
  profileAverage: number | null;
  threshold: number | null;
  profile: ProgressiveProfile | undefined;
  marks: Record<string, number | null>;
  subjectNamesAr: Record<string, string>;
}): {
  compatibility: ProgressiveWishCompatibility | null;
  satisfied: boolean | null;
  belowThresholdSubjects: ProgressiveBelowThresholdSubject[];
} {
  const { optionType, profileAverage, threshold, profile, marks, subjectNamesAr } = params;
  if (optionType !== 'STREAM') {
    return { compatibility: null, satisfied: true, belowThresholdSubjects: [] };
  }
  if (profileAverage === null || threshold === null) {
    return { compatibility: null, satisfied: null, belowThresholdSubjects: [] };
  }

  const belowThresholdSubjects: ProgressiveBelowThresholdSubject[] = [];
  for (const subj of profile?.subjects ?? []) {
    if (subj.threshold === null || subj.threshold === undefined) continue;
    const mark = marks[subj.subjectCode] ?? null;
    if (mark !== null && mark < subj.threshold) {
      belowThresholdSubjects.push({
        subjectCode: subj.subjectCode,
        subjectNameAr: subjectNamesAr[subj.subjectCode] ?? subj.subjectCode,
        mark,
        threshold: subj.threshold,
      });
    }
  }

  if (profileAverage < threshold) {
    return { compatibility: 'NONE', satisfied: false, belowThresholdSubjects };
  }
  if (belowThresholdSubjects.length > 0) {
    return { compatibility: 'PARTIAL', satisfied: false, belowThresholdSubjects };
  }
  return { compatibility: 'FULL', satisfied: true, belowThresholdSubjects: [] };
}

function evaluateStudent(params: {
  student: ProgressiveStudentInput;
  station: ProgressiveStation;
  schoolYearStartYear: number;
  subjectNamesAr: Record<string, string>;
  curriculum: ProgressiveCurriculumItem[];
  relevantOptions: ProgressiveOption[];
  optionsById: Map<number, ProgressiveOption>;
  profilesByOptionId: Map<number, ProgressiveProfile>;
  admissionAverage: number;
  maxAge: number;
  maxRepeats: number;
}): ProgressivePointView {
  const {
    student,
    station,
    schoolYearStartYear,
    subjectNamesAr,
    curriculum,
    relevantOptions,
    optionsById,
    profilesByOptionId,
    admissionAverage,
    maxAge,
    maxRepeats,
  } = params;

  const marks = stationSubjectMarks(student, station);
  const generalAverage = stationGeneralAverage(student, station, curriculum);
  const ageAtReference = computeAgeAtEndOfStartYear(student.birthDate, schoolYearStartYear);
  const status = classifyStatus({
    student,
    generalAverage,
    ageAtReference,
    admissionAverage,
    maxAge,
    maxRepeats,
  });

  const profileAverages: Record<number, number | null> = {};
  const missingByOption = new Map<number, string[]>();
  for (const opt of relevantOptions) {
    if (opt.type !== 'STREAM') continue;
    const profile = profilesByOptionId.get(opt.id);
    if (!profile) {
      profileAverages[opt.id] = null;
      continue;
    }
    const res = computeProfileAverage(marks, profile, subjectNamesAr);
    profileAverages[opt.id] = res.average;
    if (res.missingSubjects.length > 0) {
      missingByOption.set(opt.id, res.missingSubjects);
    }
  }

  const sortedWishes = [...student.wishes].sort((a, b) => a.rank - b.rank);
  const wishes: ProgressiveWishEvaluation[] = sortedWishes.map((w) => {
    const opt = optionsById.get(w.optionId);
    const profile = profilesByOptionId.get(w.optionId);
    const optionType = opt?.type ?? 'STREAM';
    const profileAverage = optionType === 'STREAM' ? (profileAverages[w.optionId] ?? null) : null;
    const threshold = optionType === 'STREAM' ? (profile?.defaultThreshold ?? null) : null;
    const { compatibility, satisfied, belowThresholdSubjects } = evaluateWishCompatibility({
      optionType,
      profileAverage,
      threshold,
      profile,
      marks,
      subjectNamesAr,
    });
    return {
      rank: w.rank,
      optionId: w.optionId,
      optionNameAr: opt?.nameAr ?? '',
      optionType,
      profileAverage,
      threshold,
      satisfied,
      compatibility,
      belowThresholdSubjects,
      missingSubjects: missingByOption.get(w.optionId) ?? [],
    };
  });

  let proposedOptionId: number | null = null;
  let proposedOptionNameAr: string | null = null;
  if (status === 'CANDIDATE') {
    const firstSatisfied = wishes.find((w) => w.satisfied === true);
    if (firstSatisfied) {
      proposedOptionId = firstSatisfied.optionId;
      proposedOptionNameAr = firstSatisfied.optionNameAr;
    }
  }

  const placementOutcome =
    status !== 'CANDIDATE'
      ? 'NOT_CANDIDATE'
      : proposedOptionId !== null
        ? 'PLACED'
        : 'WAITING';

  return {
    status,
    generalAverage,
    subjectMarks: marks,
    wishes,
    profileAverages,
    proposedOptionId,
    proposedOptionNameAr,
    placementOutcome,
    placedOptionId: proposedOptionId,
    placedOptionNameAr: proposedOptionNameAr,
  };
}

/** Evaluates one progressive orientation station directly from raw grades, desires, and profiles. */
export function evaluateProgressiveStation(input: ProgressiveStationInput): ProgressivePoint {
  const optionsById = new Map(input.options.map((o) => [o.id, o]));
  const profilesByOptionId = new Map(input.profiles.map((p) => [p.optionId, p]));
  const admissionAverage = input.admissionAverage ?? DEFAULT_ADMISSION_AVERAGE;
  const maxAge = input.maxAge ?? DEFAULT_MAX_AGE;
  const maxRepeats = input.maxRepeats ?? DEFAULT_MAX_REPEATS;

  const students: ProgressiveEvaluatedStudent[] = input.students.map((student) => {
    const curriculum =
      input.curriculum[levelStreamKey(student.levelCode, student.sourceStreamCode)] ?? [];
    const relevantOptions = input.options.filter(
      (o) => o.levelCode === student.levelCode && o.sourceStreamCode === student.sourceStreamCode,
    );
    return {
      studentId: student.id,
      nameAr: student.nameAr,
      classId: student.classId,
      classCode: student.classCode,
      levelCode: student.levelCode,
      sourceStreamCode: student.sourceStreamCode,
      point: evaluateStudent({
        student,
        station: input.station,
        schoolYearStartYear: input.schoolYearStartYear,
        subjectNamesAr: input.subjectNamesAr,
        curriculum,
        relevantOptions,
        optionsById,
        profilesByOptionId,
        admissionAverage,
        maxAge,
        maxRepeats,
      }),
    };
  });

  return {
    station: input.station,
    generatedAt: input.generatedAt,
    options: input.options,
    students,
  };
}
