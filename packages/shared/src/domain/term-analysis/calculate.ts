import { groupFindingsByDiagnosis, type ResolvedRule } from '../findings';
import {
  isAverageMismatch,
  resolveTermAverage,
  type TermAverageSource,
  weightedTermAverage,
} from '../term-average';
import { evaluateTermRules } from './rules';
import { bandCounts, competitionRanks, mean } from './stats';
import {
  DEFAULT_TERM_ANALYSIS_OPTIONS,
  type GroupStats,
  type SchoolTerm,
  type StudentDelta,
  type StudentLine,
  type SubjectStats,
  type TermAnalysisInput,
  type TermAnalysisOptions,
  type TermAnalysisResult,
  type TermKey,
} from './types';

/**
 * Term analysis (TERM_ANALYSIS): statistics from the school down to the student for
 * one term or the year. Pure: no database, no "today". A missing value is left out of
 * every denominator and listed in `excluded`, never counted as 0.
 */

const PASS_MARK = 10;
const SCHOOL_TERMS: SchoolTerm[] = ['T1', 'T2', 'T3'];
const PREVIOUS_TERM: Record<TermKey, SchoolTerm | null> = { T1: null, T2: 'T1', T3: 'T2', ANNUAL: null };

type Student = TermAnalysisInput['students'][number];
type ClassInfo = TermAnalysisInput['classes'][number];
type Marks = Record<string, number | null>;

/** One student's values for the analysed term and the previous one. */
export interface StudentValues {
  student: Student;
  cls: ClassInfo;
  value: number | null;
  source: TermAverageSource | null;
  complete: boolean;
  computed: number | null;
  mismatch: boolean;
  previous: number | null;
  /** Marks of the analysed term (annual: mean of the three, if all exist), by subject code. */
  marks: Marks;
  previousMarks: Marks;
}

const isNum = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v);
const curriculumKey = (c: ClassInfo) => `${c.levelCode}|${c.streamCode ?? ''}`;
const delta = (cur: number | null, prev: number | null) => (isNum(cur) && isNum(prev) ? cur - prev : null);

function subjectsOf(input: TermAnalysisInput, cls: ClassInfo, student: Student) {
  const curriculum = input.curriculum[curriculumKey(cls)] ?? [];
  const codes = new Set(curriculum.map((s) => s.code));
  for (const t of SCHOOL_TERMS) for (const code of Object.keys(student.marks[t] ?? {})) codes.add(code);
  return { curriculum, codes: [...codes] };
}

function termResolved(student: Student, curriculum: Array<{ code: string; coefficient: number }>, t: SchoolTerm) {
  return resolveTermAverage(student.storedAverages[t] ?? null, weightedTermAverage(curriculum, student.marks[t] ?? {}));
}

function marksOf(student: Student, codes: string[], term: TermKey): Marks {
  const at = (t: SchoolTerm, code: string) => student.marks[t]?.[code] ?? null;
  return Object.fromEntries(
    codes.map((code) => {
      if (term !== 'ANNUAL') return [code, at(term, code)];
      const all = SCHOOL_TERMS.map((t) => at(t, code));
      return [code, all.every(isNum) ? (mean(all) as number) : null];
    }),
  );
}

export function studentValues(input: TermAnalysisInput, student: Student, cls: ClassInfo): StudentValues {
  const { curriculum, codes } = subjectsOf(input, cls, student);
  const prevTerm = PREVIOUS_TERM[input.term];
  const previous = prevTerm ? termResolved(student, curriculum, prevTerm).value : null;
  const base = { student, cls, previous, marks: marksOf(student, codes, input.term) };
  const previousMarks = prevTerm ? marksOf(student, codes, prevTerm) : {};
  if (input.term === 'ANNUAL') {
    const terms = SCHOOL_TERMS.map((t) => termResolved(student, curriculum, t).value);
    const value = terms.every(isNum) ? mean(terms as number[]) : null;
    const source = value === null ? null : 'COMPUTED';
    return { ...base, previousMarks, value, source, complete: value !== null, computed: value, mismatch: false };
  }
  const r = termResolved(student, curriculum, input.term);
  return {
    ...base,
    previousMarks,
    value: r.value,
    source: r.source,
    complete: r.value !== null,
    computed: r.computed.value,
    mismatch: isAverageMismatch(r),
  };
}

export function groupStats(values: StudentValues[]): GroupStats {
  const avgs = values.map((v) => v.value).filter(isNum);
  const deltas = values.map((v) => delta(v.value, v.previous)).filter(isNum);
  const passCount = avgs.filter((a) => a >= PASS_MARK).length;
  return {
    headcount: values.length,
    withAverage: avgs.length,
    average: mean(avgs),
    highest: avgs.length ? Math.max(...avgs) : null,
    lowest: avgs.length ? Math.min(...avgs) : null,
    passCount,
    passRate: avgs.length ? (passCount / avgs.length) * 100 : null,
    below10Count: avgs.length - passCount,
    repeaters: values.filter((v) => v.student.repeating).length,
    bands: bandCounts(avgs),
    previousAverage: mean(values.map((v) => v.previous).filter(isNum)),
    progress: mean(deltas),
  };
}

function subjectStats(
  code: string,
  nameAr: string,
  levelCode: string | null,
  values: StudentValues[],
): SubjectStats {
  const marks = values.map((v) => v.marks[code]).filter(isNum);
  const deltas = values.map((v) => delta(v.marks[code] ?? null, v.previousMarks[code] ?? null)).filter(isNum);
  return {
    subjectCode: code,
    nameAr,
    levelCode,
    count: marks.length,
    mean: mean(marks),
    passRate: marks.length ? (marks.filter((m) => m >= PASS_MARK).length / marks.length) * 100 : null,
    bands: bandCounts(marks),
    rankInLevel: null,
    previousMean: mean(values.map((v) => v.previousMarks[code]).filter(isNum)),
    progress: mean(deltas),
  };
}

function groupBy<K>(values: StudentValues[], key: (v: StudentValues) => K | null): Map<K, StudentValues[]> {
  const out = new Map<K, StudentValues[]>();
  for (const v of values) {
    const k = key(v);
    if (k === null) continue;
    const list = out.get(k);
    if (list) list.push(v);
    else out.set(k, [v]);
  }
  return out;
}

/** Subject codes of a set of classes' curricula, plus any subject a student of theirs has a mark in. */
function codesOf(input: TermAnalysisInput, values: StudentValues[], classes: ClassInfo[]): string[] {
  const codes = new Set(classes.flatMap((c) => (input.curriculum[curriculumKey(c)] ?? []).map((s) => s.code)));
  for (const v of values) for (const code of Object.keys(v.marks)) codes.add(code);
  return [...codes];
}

function subjectsSection(input: TermAnalysisInput, values: StudentValues[], levelCodes: string[]): SubjectStats[] {
  const name = (code: string) => input.subjectNamesAr[code] ?? code;
  const byLevel = groupBy(values, (v) => v.cls.levelCode);
  const perLevel = levelCodes.flatMap((level) => {
    const members = byLevel.get(level) ?? [];
    const classes = input.classes.filter((c) => c.levelCode === level);
    const stats = codesOf(input, members, classes).map((code) => subjectStats(code, name(code), level, members));
    const ranks = competitionRanks(stats.map((s) => ({ key: s.subjectCode, value: s.mean })));
    return stats.map((s) => ({ ...s, rankInLevel: ranks.get(s.subjectCode) ?? null }));
  });
  const school = codesOf(input, values, input.classes).map((code) => subjectStats(code, name(code), null, values));
  return [...perLevel, ...school];
}

function studentLines(values: StudentValues[]): StudentLine[] {
  const rankWithin = (key: (v: StudentValues) => string | null) => {
    const ranks = new Map<number, number>();
    for (const members of groupBy(values, key).values()) {
      for (const [id, rank] of competitionRanks(members.map((m) => ({ key: m.student.id, value: m.value })))) {
        ranks.set(id, rank);
      }
    }
    return (v: StudentValues) => ranks.get(v.student.id) ?? null;
  };
  const byClass = rankWithin((v) => String(v.cls.id));
  const byLevel = rankWithin((v) => v.cls.levelCode);
  const byStream = rankWithin((v) => (v.cls.streamCode ? `${v.cls.levelCode}|${v.cls.streamCode}` : null));
  const bySchool = rankWithin(() => 'school');
  return values.map((v) => ({
    studentId: v.student.id,
    nameAr: v.student.nameAr,
    classId: v.cls.id,
    average: v.value,
    source: v.source,
    complete: v.complete,
    computed: v.computed,
    mismatch: v.mismatch,
    previousAverage: v.previous,
    progress: delta(v.value, v.previous),
    ranks: { class: byClass(v), level: byLevel(v), stream: byStream(v), school: bySchool(v) },
    marks: Object.entries(v.marks).map(([subjectCode, mark]) => {
      const previous = v.previousMarks[subjectCode] ?? null;
      return { subjectCode, mark, previous, delta: delta(mark, previous) };
    }),
  }));
}

function progressLists(input: TermAnalysisInput, values: StudentValues[], threshold: number) {
  if (PREVIOUS_TERM[input.term] === null) return null;
  const deltas: StudentDelta[] = values.flatMap((v) => {
    const d = delta(v.value, v.previous);
    if (d === null) return [];
    const base = { studentId: v.student.id, nameAr: v.student.nameAr, classId: v.cls.id };
    return [{ ...base, previous: v.previous as number, current: v.value as number, delta: d }];
  });
  return {
    declined: deltas.filter((d) => d.delta <= -threshold).sort((a, b) => a.delta - b.delta),
    improved: deltas.filter((d) => d.delta >= threshold).sort((a, b) => b.delta - a.delta),
  };
}

function excludedOf(input: TermAnalysisInput, values: StudentValues[]) {
  const missing = values.filter((v) => v.value === null);
  const incomplete = (v: StudentValues) => input.term !== 'ANNUAL' && v.computed !== null;
  return {
    noAverage: missing.filter((v) => !incomplete(v)).map((v) => v.student.id),
    incompleteAverage: missing.filter(incomplete).map((v) => v.student.id),
  };
}

/** Every student with a class in the input, with their values for the analysed term. */
export function buildStudentValues(input: TermAnalysisInput): StudentValues[] {
  const classById = new Map(input.classes.map((c) => [c.id, c]));
  return input.students.flatMap((s) => {
    const cls = classById.get(s.classId);
    return cls ? [studentValues(input, s, cls)] : [];
  });
}

export function calculateTermAnalysis(
  input: TermAnalysisInput,
  rules: ResolvedRule[],
  options: Partial<TermAnalysisOptions> = {},
): TermAnalysisResult {
  const opts = { ...DEFAULT_TERM_ANALYSIS_OPTIONS, ...options };
  const values = buildStudentValues(input);
  const levelCodes = [...new Set(input.classes.map((c) => c.levelCode))];
  const byClass = groupBy(values, (v) => v.cls.id);
  const byLevel = groupBy(values, (v) => v.cls.levelCode);
  const byStream = groupBy(values, (v) => (v.cls.streamCode ? `${v.cls.levelCode}|${v.cls.streamCode}` : null));

  const classes = input.classes.map((c) => ({
    ...groupStats(byClass.get(c.id) ?? []),
    classId: c.id,
    code: c.code,
    levelCode: c.levelCode,
    streamCode: c.streamCode,
  }));
  const streamKeys = [...new Set(input.classes.flatMap((c) => (c.streamCode ? [`${c.levelCode}|${c.streamCode}`] : [])))];
  const streams = streamKeys.map((key) => {
    const [levelCode, streamCode] = key.split('|') as [string, string];
    return { ...groupStats(byStream.get(key) ?? []), levelCode, streamCode };
  });
  const rankInLevel = <T extends { levelCode: string; average: number | null }>(items: T[], id: (t: T) => string) =>
    items.map((item) => {
      const peers = items.filter((p) => p.levelCode === item.levelCode);
      const ranks = competitionRanks(peers.map((p) => ({ key: id(p), value: p.average })));
      return { ...item, rankInLevel: ranks.get(id(item)) ?? null };
    });

  const { findings, proposedGroups } = evaluateTermRules(
    {
      values,
      hasPrevious: PREVIOUS_TERM[input.term] !== null,
      professorClasses: input.professorClasses,
      names: input.subjectNamesAr,
    },
    rules,
  );
  return {
    term: input.term,
    establishment: {
      ...groupStats(values),
      byGender: {
        M: groupStats(values.filter((v) => v.student.sex === 'M')),
        F: groupStats(values.filter((v) => v.student.sex === 'F')),
      },
    },
    levels: levelCodes.map((levelCode) => ({ ...groupStats(byLevel.get(levelCode) ?? []), levelCode })),
    streams: rankInLevel(streams, (s) => s.streamCode),
    classes: rankInLevel(classes, (c) => String(c.classId)),
    subjects: subjectsSection(input, values, levelCodes),
    students: studentLines(values),
    progress: progressLists(input, values, opts.progressThreshold),
    mismatches: values
      .filter((v) => v.mismatch && v.value !== null && v.computed !== null)
      .map((v) => ({ studentId: v.student.id, nameAr: v.student.nameAr, official: v.value!, computed: v.computed! })),
    excluded: excludedOf(input, values),
    findings,
    byDiagnosis: groupFindingsByDiagnosis(findings),
    proposedGroups,
  };
}
