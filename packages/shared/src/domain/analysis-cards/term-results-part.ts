import type {
  CardComputeInput,
  CardPart,
  CardPartProducer,
  PartsByEntity,
  TermResultRow,
  TermResultsPartData,
} from '../../schemas/analysis-cards';
import type { GroupStats, TermAnalysisResult, TermKey } from '../term-analysis/types';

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

const fromGroup = (term: TermKey, g: GroupStats, rank: number | null): TermResultRow => ({
  term,
  average: g.average,
  passRate: g.passRate,
  rank,
  progress: g.progress,
});

function toParts<K extends string | number>(rows: Rows<K>): Record<K, CardPart> {
  const part = (data: TermResultsPartData): CardPart => ({ key: KEY, titleAr: TITLE_AR, order: ORDER, data });
  return Object.fromEntries([...rows].map(([k, r]) => [k, part({ rows: r })])) as Record<K, CardPart>;
}

/** Card level / specialty ids of a term result's level and level|stream codes, through shared classes. */
function idMaps(input: CardComputeInput, result: TermAnalysisResult) {
  const cardClass = new Map(input.classes.map((c) => [c.id, c]));
  const levelId = new Map<string, number>();
  const specialtyId = new Map<string, number>();
  for (const c of result.classes) {
    const card = cardClass.get(c.classId);
    if (!card) continue;
    levelId.set(c.levelCode, card.levelId);
    if (c.streamCode && card.specialtyId !== null) specialtyId.set(`${c.levelCode}|${c.streamCode}`, card.specialtyId);
  }
  return { levelId, specialtyId };
}

export const termResultsPart: CardPartProducer = {
  key: KEY,
  titleAr: TITLE_AR,
  scopes: ['STUDENT', 'CLASS', 'LEVEL', 'SUBJECT', 'SPECIALTY', 'ESTABLISHMENT'],
  order: ORDER,
  produce(input: CardComputeInput): PartsByEntity {
    const saved = TERM_ORDER.flatMap((t) => (input.termResults?.[t] ? [[t, input.termResults[t]] as const] : []));
    if (saved.length === 0) return {};

    const students: Rows<number> = new Map();
    const classes: Rows<number> = new Map();
    const levels: Rows<number> = new Map();
    const specialties: Rows<number> = new Map();
    const subjects: Rows<string> = new Map();
    const establishment: TermResultRow[] = [];

    for (const [term, result] of saved) {
      const ids = idMaps(input, result);
      for (const s of result.students) {
        push(students, s.studentId, { term, average: s.average, passRate: null, rank: s.ranks.class, progress: s.progress });
      }
      for (const c of result.classes) push(classes, c.classId, fromGroup(term, c, c.rankInLevel));
      for (const l of result.levels) push(levels, ids.levelId.get(l.levelCode), fromGroup(term, l, null));
      for (const s of result.streams) {
        push(specialties, ids.specialtyId.get(`${s.levelCode}|${s.streamCode}`), fromGroup(term, s, s.rankInLevel));
      }
      for (const s of result.subjects.filter((x) => x.levelCode === null)) {
        push(subjects, s.subjectCode, { term, average: s.mean, passRate: s.passRate, rank: null, progress: s.progress });
      }
      establishment.push(fromGroup(term, result.establishment, null));
    }

    return {
      students: toParts(students),
      classes: toParts(classes),
      levels: toParts(levels),
      specialties: toParts(specialties),
      subjects: toParts(subjects),
      establishment: { key: KEY, titleAr: TITLE_AR, order: ORDER, data: { rows: establishment } satisfies TermResultsPartData },
    };
  },
};
