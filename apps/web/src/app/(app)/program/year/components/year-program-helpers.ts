import {
  isHoliday,
  type ProgramItemView,
  type SchoolTermView,
  type SchoolYearDto,
  schoolWeekOf,
  type TaskStatus,
  type TermType,
  weekDates,
} from '@oriachad/shared';

export const STATUS_LABELS: Record<TaskStatus, string> = {
  PLANNED: 'مخطط',
  IN_PROGRESS: 'قيد الإنجاز',
  PAUSED: 'متوقف مؤقتًا',
  DONE: 'منجز',
  CANCELLED: 'ملغى',
  NOT_COMPLETED: 'غير مكتمل',
};

export const STATUS_COLORS: Record<TaskStatus, string> = {
  PLANNED: 'bg-slate-400',
  IN_PROGRESS: 'bg-blue-500',
  PAUSED: 'bg-amber-500',
  DONE: 'bg-emerald-500',
  CANCELLED: 'bg-zinc-300',
  NOT_COMPLETED: 'bg-rose-400',
};

export const CATEGORY_FILTERS = [
  { code: '', label: 'الكل' },
  { code: 'TCG', label: 'إرشاد (TCG)' },
  { code: 'TCE', label: 'تقييم (TCE)' },
  { code: 'TCI', label: 'إعلام (TCI)' },
  { code: 'TCP', label: 'تخطيط (TCP)' },
] as const;

export const CATEGORY_BADGE_STYLES: Record<string, string> = {
  TCG: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  TCE: 'bg-purple-50 text-purple-700 border-purple-200',
  TCI: 'bg-sky-50 text-sky-700 border-sky-200',
  TCP: 'bg-slate-100 text-slate-700 border-slate-200',
};

export const TERM_LABELS: Record<TermType, string> = {
  T1: 'الفصل الأول',
  T2: 'الفصل الثاني',
  T3: 'الفصل الثالث',
};

// Algerian Arabic month names used by the timeline header.
export const MONTHS_AR = [
  'جانفي',
  'فيفري',
  'مارس',
  'أفريل',
  'ماي',
  'جوان',
  'جويلية',
  'أوت',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
] as const;

export const WEEK_PX = 34;

export interface TimelineWeek {
  n: number;
  first: string;
  month: number;
  holiday: boolean;
}

export interface TimelineMonth {
  key: string;
  month: number;
  firstDate: string;
  span: number;
}

export interface TimelineTerm {
  key: string;
  term: TermType;
  label: string;
  span: number;
}

export interface TimelineDrag {
  id: number;
  mode: 'move' | 'resize';
  startX: number;
  deltaWeeks: number;
}

export type BarTone = 'overdue' | 'inProgress' | 'done' | 'planned';

export interface ProgramKpis {
  total: number;
  overdue: number;
  inProgress: number;
  done: number;
}

/** Shift an ISO date (`YYYY-MM-DD`) by `days` calendar days in UTC. */
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(Date.UTC(y!, m! - 1, d!) + days * 86400000);
  return t.toISOString().slice(0, 10);
}

/** Build the ordered school weeks for the timeline grid, marking full-week holidays. */
export function buildTimelineWeeks(
  year: SchoolYearDto | null,
  holidays: Array<{ startsOn: string; endsOn: string }>,
): TimelineWeek[] {
  if (!year) return [];
  const count = schoolWeekOf(year.endsOn, year.startsOn);
  return Array.from({ length: count }, (_, i) => {
    const days = weekDates(i + 1, year.startsOn);
    return {
      n: i + 1,
      first: days[0]!,
      month: Number(days[0]!.slice(5, 7)) - 1,
      holiday: days.every((d) => isHoliday(d, holidays)),
    };
  });
}

/** Group consecutive weeks by calendar month for the timeline header. */
export function groupTimelineMonths(weeks: TimelineWeek[]): TimelineMonth[] {
  const out: TimelineMonth[] = [];
  for (const w of weeks) {
    const last = out[out.length - 1];
    if (last && last.month === w.month) {
      last.span++;
    } else {
      out.push({ key: `${w.first}-${w.month}`, month: w.month, firstDate: w.first, span: 1 });
    }
  }
  return out;
}

/** Resolve which school term (`T1` | `T2` | `T3`) a date falls into. */
export function resolveTermForDate(iso: string, terms: SchoolTermView[]): TermType {
  const matched = terms.find((t) => iso >= t.startsOn && iso <= t.endsOn);
  if (matched) return matched.term;
  const month = Number(iso.slice(5, 7));
  if (month >= 8 || month === 12) return 'T1';
  if (month >= 1 && month <= 3) return 'T2';
  return 'T3';
}

/** Group timeline months into Term header spans (`الفصل الأول` / `الثاني` / `الثالث`). */
export function groupTimelineTerms(
  months: TimelineMonth[],
  terms: SchoolTermView[],
): TimelineTerm[] {
  const out: TimelineTerm[] = [];
  for (const m of months) {
    const term = resolveTermForDate(m.firstDate, terms);
    const last = out[out.length - 1];
    if (last && last.term === term) {
      last.span += m.span;
    } else {
      out.push({ key: `${term}-${m.key}`, term, label: TERM_LABELS[term], span: m.span });
    }
  }
  return out;
}

/** Compute the 4 KPI summary counts for the Annual Program header cards. */
export function computeProgramKpis(items: ProgramItemView[]): ProgramKpis {
  let overdue = 0;
  let inProgress = 0;
  let done = 0;
  for (const item of items) {
    if (item.overdue) overdue++;
    if (item.status === 'IN_PROGRESS') inProgress++;
    if (item.status === 'DONE') done++;
  }
  return { total: items.length, overdue, inProgress, done };
}

/** Compute completion percentage (0..100) for a program item. */
export function itemProgressPct(item: ProgramItemView): number {
  if (item.status === 'DONE') return 100;
  if (!item.progress.total) return 0;
  return Math.min(100, Math.round((item.progress.done / item.progress.total) * 100));
}

/** Determine the visual tone of a timeline bar / status dot. */
export function getBarTone(item: ProgramItemView): BarTone {
  if (item.status === 'DONE') return 'done';
  if (item.overdue) return 'overdue';
  if (item.status === 'IN_PROGRESS') return 'inProgress';
  return 'planned';
}

/** Filter and sort program items by category, KPI quick-filter, and optional term grouping. */
export function filterAndSortProgramItems(
  items: ProgramItemView[],
  options: {
    categoryCode: string;
    kpiFilter: 'all' | 'overdue' | 'inProgress' | 'done';
    groupByTerm: boolean;
    terms: SchoolTermView[];
  },
): ProgramItemView[] {
  const filtered = items.filter((item) => {
    if (options.categoryCode && item.categoryCode !== options.categoryCode) return false;
    if (options.kpiFilter === 'overdue' && !item.overdue) return false;
    if (options.kpiFilter === 'inProgress' && item.status !== 'IN_PROGRESS') return false;
    if (options.kpiFilter === 'done' && item.status !== 'DONE') return false;
    return true;
  });
  return [...filtered].sort((a, b) => {
    if (options.groupByTerm) {
      const ta = resolveTermForDate(a.plannedStart, options.terms);
      const tb = resolveTermForDate(b.plannedStart, options.terms);
      const comp = ta.localeCompare(tb);
      if (comp !== 0) return comp;
    }
    return a.plannedStart.localeCompare(b.plannedStart);
  });
}

export interface TermGroup {
  term: TermType;
  label: string;
  items: ProgramItemView[];
}

/** Group items into ordered Term sections (`T1`, `T2`, `T3`), omitting empty terms. */
export function groupItemsByTerm(
  items: ProgramItemView[],
  terms: SchoolTermView[],
): TermGroup[] {
  const buckets: Record<TermType, ProgramItemView[]> = { T1: [], T2: [], T3: [] };
  for (const item of items) {
    buckets[resolveTermForDate(item.plannedStart, terms)].push(item);
  }
  return (['T1', 'T2', 'T3'] as const)
    .filter((t) => buckets[t].length > 0)
    .map((t) => ({ term: t, label: TERM_LABELS[t], items: buckets[t] }));
}

/** Compute logical inline-start offset (%) and width (%) for a responsive timeline bar. */
export function computeBarPercent(
  item: ProgramItemView,
  year: SchoolYearDto | null,
  totalWeeks: number,
  drag: TimelineDrag | null,
): { inlineStartPct: number; widthPct: number } | null {
  if (!year || totalWeeks <= 0) return null;
  if (item.isPermanent) {
    return { inlineStartPct: 0, widthPct: 100 };
  }
  let start = schoolWeekOf(item.plannedStart, year.startsOn);
  let end = schoolWeekOf(item.plannedEnd, year.startsOn);
  if (drag?.id === item.id) {
    if (drag.mode === 'move') {
      start += drag.deltaWeeks;
      end += drag.deltaWeeks;
    } else {
      end = Math.max(start, end + drag.deltaWeeks);
    }
  }
  const clampedStart = Math.max(1, Math.min(totalWeeks, start));
  const clampedEnd = Math.max(clampedStart, Math.min(totalWeeks, end));
  return {
    inlineStartPct: ((clampedStart - 1) / totalWeeks) * 100,
    widthPct: ((clampedEnd - clampedStart + 1) / totalWeeks) * 100,
  };
}
