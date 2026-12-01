import type {
  CareLevelCountView,
  OfficialActivityView,
  SectorGroupView,
  SectorLevelView,
  TaskStatus,
} from '@oriachad/shared';

/** Label for a level that could not be determined. */
const UNKNOWN_LEVEL_AR = 'غير محدد';

export interface LevelFact {
  levelCode: string | null;
  levelNameAr: string | null;
  levelOrder: number | null;
}

export interface SectorCountRow extends LevelFact {
  streamCode: string | null;
  streamNameAr: string | null;
  sex: 'M' | 'F';
  repeating: boolean;
  count: number;
}

export interface ProgramActivityRow {
  programItemId: number;
  titleAr: string;
  plannedStart: string;
  plannedEnd: string;
  status: TaskStatus;
  categoryCode: string | null;
  /** Distinct owned classes the task targets (the same classes `levelNamesAr` names). */
  classCount: number;
  /** Steps done on or before the period end. */
  doneSteps: number;
  totalSteps: number;
  /** DONE, with `done_at` (an Africa/Algiers day) on or before the period end. */
  doneByPeriodEnd: boolean;
  levelNamesAr: string[];
  feedback: string | null;
}

export interface CareSessionRow {
  id: number;
  kind: 'INDIVIDUAL' | 'GROUP';
  withParent: boolean;
  topicAr: string | null;
  /** One entry for an individual session; one per present attendee / member for a group. */
  levels: LevelFact[];
}

export type ReportAxis = 'information' | 'guidance' | 'other' | null;

/** `null` means the category is intentionally excluded from the report. */
const AXIS_BY_CATEGORY: Readonly<Record<string, ReportAxis>> = {
  TCI: 'information',
  TC0: 'guidance',
  TCR: 'guidance',
  TCG: null,
};

export function axisForCategory(code: string | null): ReportAxis {
  if (code === null || !Object.hasOwn(AXIS_BY_CATEGORY, code)) return 'other';
  return AXIS_BY_CATEGORY[code] ?? null;
}

const orderOf = (level: LevelFact): number => level.levelOrder ?? Number.MAX_SAFE_INTEGER;

/** The most frequent coded level; ties go to the lowest level order. */
export function majorityLevel(levels: LevelFact[]): LevelFact | null {
  const tally = new Map<string, { fact: LevelFact; n: number }>();
  for (const level of levels) {
    if (level.levelCode === null) continue;
    const entry = tally.get(level.levelCode);
    if (entry) entry.n += 1;
    else tally.set(level.levelCode, { fact: level, n: 1 });
  }
  let best: { fact: LevelFact; n: number } | null = null;
  for (const entry of tally.values()) {
    if (!best || entry.n > best.n || (entry.n === best.n && orderOf(entry.fact) < orderOf(best.fact))) {
      best = entry;
    }
  }
  return best?.fact ?? null;
}

export function toSectorStats(rows: SectorCountRow[]): { levels: SectorLevelView[] } {
  const levels = new Map<string, { fact: LevelFact; groups: Map<string, SectorGroupView> }>();
  for (const row of rows) {
    const levelKey = row.levelCode ?? '';
    let level = levels.get(levelKey);
    if (!level) {
      level = { fact: row, groups: new Map() };
      levels.set(levelKey, level);
    }
    const groupKey = row.streamCode ?? '';
    let group = level.groups.get(groupKey);
    if (!group) {
      group = {
        streamCode: row.streamCode,
        streamNameAr: row.streamNameAr,
        girls: 0,
        boys: 0,
        total: 0,
        repeatGirls: 0,
        repeatBoys: 0,
        repeatTotal: 0,
      };
      level.groups.set(groupKey, group);
    }
    const girl = row.sex === 'F';
    group.total += row.count;
    if (girl) group.girls += row.count;
    else group.boys += row.count;
    if (row.repeating) {
      group.repeatTotal += row.count;
      if (girl) group.repeatGirls += row.count;
      else group.repeatBoys += row.count;
    }
  }
  const sorted = [...levels.values()].sort((a, b) => orderOf(a.fact) - orderOf(b.fact));
  return {
    levels: sorted.map(({ fact, groups }) => ({
      levelCode: fact.levelCode,
      levelNameAr: fact.levelNameAr ?? UNKNOWN_LEVEL_AR,
      groups: [...groups.values()].sort((a, b) =>
        (a.streamCode ?? '').localeCompare(b.streamCode ?? ''),
      ),
    })),
  };
}

export function toRepeaters(rows: SectorCountRow[]): { total: number; girls: number } {
  let total = 0;
  let girls = 0;
  for (const row of rows) {
    if (!row.repeating) continue;
    total += row.count;
    if (row.sex === 'F') girls += row.count;
  }
  return { total, girls };
}

/** Counts each session once, under its majority level (unknown when none is coded). */
export function toLevelCounts(sessions: CareSessionRow[]): CareLevelCountView[] {
  const unknown: LevelFact = { levelCode: null, levelNameAr: UNKNOWN_LEVEL_AR, levelOrder: null };
  const buckets = new Map<string, { fact: LevelFact; count: number; topics: Set<string> }>();
  for (const session of sessions) {
    const fact = majorityLevel(session.levels) ?? unknown;
    const key = fact.levelCode ?? '';
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { fact, count: 0, topics: new Set() };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    if (session.topicAr) bucket.topics.add(session.topicAr);
  }
  return [...buckets.values()]
    .sort((a, b) => orderOf(a.fact) - orderOf(b.fact))
    .map(({ fact, count, topics }) => ({
      levelCode: fact.levelCode,
      levelNameAr: fact.levelNameAr ?? UNKNOWN_LEVEL_AR,
      count,
      topicsAr: [...topics],
    }));
}

/** Progress as of the period end: a task finished later counts by its steps done in time. */
export function progressPct(row: ProgramActivityRow): number {
  if (row.status === 'DONE' && row.doneByPeriodEnd) return 100;
  if (row.totalSteps > 0) return Math.round((row.doneSteps / row.totalSteps) * 100);
  return 0;
}

export function toActivityView(row: ProgramActivityRow): OfficialActivityView {
  return {
    programItemId: row.programItemId,
    titleAr: row.titleAr,
    plannedStart: row.plannedStart,
    plannedEnd: row.plannedEnd,
    status: row.status,
    progressPct: progressPct(row),
    classCount: row.classCount,
    audienceAr: row.levelNamesAr.join('، '),
    feedback: row.feedback,
  };
}
