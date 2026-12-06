import type {
  CardComputeInput,
  CardDiagnosisItem,
  CardPart,
  CardPartProducer,
  PartsByEntity,
  TermResultRow,
  TermResultsPartData,
} from '../../schemas/analysis-cards';
import type { Finding } from '../findings';
import type { GroupStats, StudentLine, SubjectStats, TermAnalysisResult, TermKey } from '../term-analysis/types';

/**
 * TERM_RESULTS card part: the saved term analyses (T1, T2, T3, annual) of each entity,
 * one row per saved term. Pure: reads only `input.termResults`. Levels and streams are
 * matched to the card ids through the classes both sides share.
 */

const KEY = 'TERM_RESULTS';
const TITLE_AR = 'نتائج الفصول';
const ORDER = 3;
const TERM_ORDER: TermKey[] = ['T1', 'T2', 'T3', 'ANNUAL'];

type Rows<K extends string | number> = Map<K, TermResultRow[]>;

function push<K extends string | number>(rows: Rows<K>, key: K | undefined | null, row: TermResultRow) {
  if (key === undefined || key === null) return;
  rows.set(key, [...(rows.get(key) ?? []), row]);
}

type GroupSubjectRow = NonNullable<TermResultRow['groupSubjects']>[number];

const round2 = (v: number) => Math.round(v * 100) / 100;

function mapSubjectStats(rows: SubjectStats[]): GroupSubjectRow[] {
  return rows.map((s) => ({
    subjectCode: s.subjectCode,
    nameAr: s.nameAr,
    count: s.count,
    mean: s.mean,
    passRate: s.passRate,
    rank: s.rankInLevel,
    progress: s.progress,
  }));
}

function subjectsFromStudents(
  students: StudentLine[],
  subjectNamesAr: Record<string, string>,
): GroupSubjectRow[] {
  const buckets = new Map<string, { marks: number[]; deltas: number[] }>();
  for (const st of students) {
    for (const m of st.marks) {
      if (m.mark === null) continue;
      const b = buckets.get(m.subjectCode) ?? { marks: [], deltas: [] };
      b.marks.push(m.mark);
      if (m.delta !== null) b.deltas.push(m.delta);
      buckets.set(m.subjectCode, b);
    }
  }
  const rows: GroupSubjectRow[] = [...buckets.entries()].map(([subjectCode, { marks, deltas }]) => {
    const count = marks.length;
    const mean = count > 0 ? round2(marks.reduce((a, b) => a + b, 0) / count) : null;
    const passCount = marks.filter((v) => v >= 10).length;
    const passRate = count > 0 ? Math.round((passCount / count) * 1000) / 10 : null;
    const progress = deltas.length > 0 ? round2(deltas.reduce((a, b) => a + b, 0) / deltas.length) : null;
    return {
      subjectCode,
      nameAr: subjectNamesAr[subjectCode] ?? subjectCode,
      count,
      mean,
      passRate,
      rank: null,
      progress,
    };
  });
  rows.sort((a, b) => (b.mean ?? -1) - (a.mean ?? -1));
  let prevMean: number | null = null;
  let prevRank = 0;
  return rows.map((r, i) => {
    if (r.mean === null) return r;
    const rank = prevMean !== null && r.mean === prevMean ? prevRank : i + 1;
    prevMean = r.mean;
    prevRank = rank;
    return { ...r, rank };
  });
}

const fromGroup = (
  term: TermKey,
  g: GroupStats,
  rank: number | null,
  groupSubjects?: GroupSubjectRow[],
  diagnoses?: CardDiagnosisItem[],
): TermResultRow => ({
  term,
  average: g.average,
  passRate: g.passRate,
  rank,
  progress: g.progress,
  headcount: g.headcount,
  withAverage: g.withAverage,
  passCount: g.passCount,
  below10Count: g.below10Count,
  repeaters: g.repeaters,
  highest: g.highest,
  lowest: g.lowest,
  bands: g.bands,
  ...(groupSubjects && groupSubjects.length > 0 ? { groupSubjects } : {}),
  ...(diagnoses && diagnoses.length > 0 ? { diagnoses } : {}),
});

function toParts<K extends string | number>(rows: Rows<K>): Record<K, CardPart> {
  const part = (data: TermResultsPartData): CardPart => ({ key: KEY, titleAr: TITLE_AR, order: ORDER, data });
  return Object.fromEntries([...rows].map(([k, r]) => [k, part({ rows: r })])) as Record<K, CardPart>;
}

/** Card level / stream ids of a term result's level and level|stream codes, through shared classes. */
function idMaps(input: CardComputeInput, result: TermAnalysisResult) {
  const cardClass = new Map(input.classes.map((c) => [c.id, c]));
  const levelId = new Map<string, number>();
  const streamId = new Map<string, number>();
  for (const c of result.classes) {
    const card = cardClass.get(c.classId);
    if (!card) continue;
    levelId.set(c.levelCode, card.levelId);
    if (c.streamCode && card.streamId !== null) streamId.set(`${c.levelCode}|${c.streamCode}`, card.streamId);
  }
  return { levelId, streamId };
}

function findingsLookup(findings: Finding[], ids: ReturnType<typeof idMaps>) {
  const byStudent = new Map<number, CardDiagnosisItem[]>();
  const byClass = new Map<number, CardDiagnosisItem[]>();
  const byLevel = new Map<number, CardDiagnosisItem[]>();
  const byStream = new Map<number, CardDiagnosisItem[]>();
  const bySubject = new Map<string, CardDiagnosisItem[]>();
  const establishment: CardDiagnosisItem[] = [];

  const add = <K>(map: Map<K, CardDiagnosisItem[]>, k: K | undefined, item: CardDiagnosisItem) => {
    if (k === undefined) return;
    map.set(k, [...(map.get(k) ?? []), item]);
  };

  for (const f of findings) {
    const item: CardDiagnosisItem = { diagnosisTitleAr: f.diagnosis.titleAr, whyAr: f.whyAr };
    if (f.target.kind === 'STUDENT') add(byStudent, Number(f.target.id), item);
    else if (f.target.kind === 'CLASS') add(byClass, Number(f.target.id), item);
    else if (f.target.kind === 'LEVEL') add(byLevel, ids.levelId.get(String(f.target.id)), item);
    else if (f.target.kind === 'STREAM') add(byStream, ids.streamId.get(String(f.target.id)), item);
    else if (f.target.kind === 'SUBJECT') add(bySubject, String(f.target.id), item);
  }
  return { byStudent, byClass, byLevel, byStream, bySubject, establishment };
}

export const termResultsPart: CardPartProducer = {
  key: KEY,
  titleAr: TITLE_AR,
  scopes: ['STUDENT', 'CLASS', 'LEVEL', 'SUBJECT', 'STREAM', 'ESTABLISHMENT'],
  order: ORDER,
  produce(input: CardComputeInput): PartsByEntity {
    const saved = TERM_ORDER.flatMap((t) => (input.termResults?.[t] ? [[t, input.termResults[t]] as const] : []));
    if (saved.length === 0) return {};

    const students: Rows<number> = new Map();
    const classes: Rows<number> = new Map();
    const levels: Rows<number> = new Map();
    const streams: Rows<number> = new Map();
    const subjects: Rows<string> = new Map();
    const establishment: TermResultRow[] = [];

    for (const [term, result] of saved) {
      const ids = idMaps(input, result);
      const diags = findingsLookup(result.findings ?? [], ids);
      for (const s of result.students) {
        const stDiags = diags.byStudent.get(s.studentId);
        push(students, s.studentId, {
          term,
          average: s.average,
          passRate: null,
          rank: s.ranks.class,
          progress: s.progress,
          ranks: s.ranks,
          subjects: s.marks.map((m) => ({
            subjectCode: m.subjectCode,
            nameAr: input.subjectNamesAr[m.subjectCode] ?? m.subjectCode,
            mark: m.mark,
            previous: m.previous,
            delta: m.delta,
          })),
          ...(stDiags && stDiags.length > 0 ? { diagnoses: stDiags } : {}),
        });
      }
      for (const c of result.classes) {
        const classStudents = result.students.filter((st) => st.classId === c.classId);
        push(
          classes,
          c.classId,
          fromGroup(term, c, c.rankInLevel, subjectsFromStudents(classStudents, input.subjectNamesAr), diags.byClass.get(c.classId)),
        );
      }
      for (const l of result.levels) {
        const levelId = ids.levelId.get(l.levelCode);
        const levelSubjects = mapSubjectStats(result.subjects.filter((x) => x.levelCode === l.levelCode));
        push(levels, levelId, fromGroup(term, l, null, levelSubjects, levelId !== undefined ? diags.byLevel.get(levelId) : undefined));
      }
      for (const s of result.streams) {
        const streamId = ids.streamId.get(`${s.levelCode}|${s.streamCode}`);
        const streamClassIds = new Set(
          result.classes
            .filter((c) => c.levelCode === s.levelCode && c.streamCode === s.streamCode)
            .map((c) => c.classId),
        );
        const streamStudents = result.students.filter((st) => streamClassIds.has(st.classId));
        push(
          streams,
          streamId,
          fromGroup(term, s, s.rankInLevel, subjectsFromStudents(streamStudents, input.subjectNamesAr), streamId !== undefined ? diags.byStream.get(streamId) : undefined),
        );
      }
      for (const s of result.subjects.filter((x) => x.levelCode === null)) {
        const subDiags = diags.bySubject.get(s.subjectCode);
        push(subjects, s.subjectCode, {
          term,
          average: s.mean,
          passRate: s.passRate,
          rank: s.rankInLevel,
          progress: s.progress,
          headcount: s.count,
          bands: s.bands,
          ...(subDiags && subDiags.length > 0 ? { diagnoses: subDiags } : {}),
        });
      }
      const estSubjects = mapSubjectStats(result.subjects.filter((x) => x.levelCode === null));
      establishment.push({
        ...fromGroup(term, result.establishment, null, estSubjects, diags.establishment),
        byGender: {
          M: {
            headcount: result.establishment.byGender.M.headcount,
            withAverage: result.establishment.byGender.M.withAverage,
            average: result.establishment.byGender.M.average,
            passCount: result.establishment.byGender.M.passCount,
            passRate: result.establishment.byGender.M.passRate,
            below10Count: result.establishment.byGender.M.below10Count,
            repeaters: result.establishment.byGender.M.repeaters,
            highest: result.establishment.byGender.M.highest,
            lowest: result.establishment.byGender.M.lowest,
          },
          F: {
            headcount: result.establishment.byGender.F.headcount,
            withAverage: result.establishment.byGender.F.withAverage,
            average: result.establishment.byGender.F.average,
            passCount: result.establishment.byGender.F.passCount,
            passRate: result.establishment.byGender.F.passRate,
            below10Count: result.establishment.byGender.F.below10Count,
            repeaters: result.establishment.byGender.F.repeaters,
            highest: result.establishment.byGender.F.highest,
            lowest: result.establishment.byGender.F.lowest,
          },
        },
      });
    }

    return {
      students: toParts(students),
      classes: toParts(classes),
      levels: toParts(levels),
      streams: toParts(streams),
      subjects: toParts(subjects),
      establishment: { key: KEY, titleAr: TITLE_AR, order: ORDER, data: { rows: establishment } satisfies TermResultsPartData },
    };
  },
};
