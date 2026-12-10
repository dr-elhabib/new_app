import { z } from 'zod';

/**
 * Band conditions shared by the analyses (decision 0.14): a band on one subject's
 * average or on the general average, combined with AND / OR. The term analysis adds
 * progress since the previous term and the pass rate of a group (decision D8). A
 * missing value makes a condition unknown (`null`), never 0.
 */

export type Metric =
  | { kind: 'SUBJECT_AVERAGE'; subject: string }
  | { kind: 'GENERAL_AVERAGE' }
  /** Change since the previous term, in points: of the general average, or of one subject. */
  | { kind: 'PROGRESS'; subject?: string }
  /** Share of marks ≥ 10, in %: of the general averages, or of one subject's marks. Groups only. */
  | { kind: 'PASS_RATE'; subject?: string }
  /** Profile average (/20) of wish N (1-based). Stream fit only. */
  | { kind: 'WISH_PROFILE'; wish: number }
  /** Rank of wish N's profile among the student's profiles (1..k). Stream fit only. */
  | { kind: 'WISH_PROFILE_RANK'; wish: number }
  /** Rank of the placed wish (0 = not placed). Stream fit only. */
  | { kind: 'GRANTED_WISH' }
  /** Share of candidates whose wish N met its threshold, in %. Stream fit groups only. */
  | { kind: 'WISH_SATISFIED_RATE'; wish: number }
  /** 1 if proposed option or status changed since previous station, else 0. Progressive only. */
  | { kind: 'PROPOSAL_CHANGED' }
  /** Profile average delta (current - previous) of wish N, in points. Progressive only. */
  | { kind: 'WISH_PROFILE_DELTA'; wish: number }
  /** Compatibility level of wish N (0 = NONE, 1 = PARTIAL, 2 = FULL). Progressive only. */
  | { kind: 'WISH_COMPATIBILITY'; wish: number }
  /** 1 if candidate at previous station downgraded to repeat/leave, else 0. Progressive only. */
  | { kind: 'STATUS_DOWNGRADE' }
  /** 1 if placement outcome is WAITING, else 0. Progressive only. */
  | { kind: 'WAITING' }
  /** Best un-wished STREAM profile minus best wished STREAM profile, in points. Progressive only. */
  | { kind: 'UNTAPPED_PROFILE_GAP' }
  /** 1 if NO_WISHES or INCOMPLETE at both stations, else 0. Progressive only. */
  | { kind: 'PERSISTENT_MISSING' }
  /** Number of wish changes in the station window. Progressive only. */
  | { kind: 'WISH_CHANGES' }
  /** Share of compared students whose proposal changed, in %. Progressive groups only. */
  | { kind: 'PROPOSAL_CHANGE_RATE' }
  /** Organization student metrics. */
  | { kind: 'PROMOTION_GAP' }
  | { kind: 'EXPECTED_REPEAT' }
  | { kind: 'EXPECTED_LEAVE' }
  | { kind: 'REPEAT_COUNT' }
  | { kind: 'AGE_MARGIN' }
  /** Organization group metrics. */
  | { kind: 'PROMOTION_RATE' }
  | { kind: 'REPEAT_RATE' }
  | { kind: 'LEAVE_RATE' }
  | { kind: 'UNCLASSIFIED_RATE' }
  | { kind: 'GROUP_SHORTFALL' }
  | { kind: 'SEATLESS_STUDENTS' }
  | { kind: 'AVERAGE_GROUP_SIZE' }
  | { kind: 'HEADCOUNT_CHANGE' };

export type MetricKind = Metric['kind'];

/** Metrics only the term analysis can evaluate (D8). */
export const TERM_ONLY_METRICS: ReadonlySet<MetricKind> = new Set(['PROGRESS']);

/** Metrics only the stream-fit (pre-orientation) analysis can evaluate. */
export const STREAM_FIT_ONLY_METRICS: ReadonlySet<MetricKind> = new Set([
  'WISH_PROFILE',
  'WISH_PROFILE_RANK',
  'GRANTED_WISH',
  'WISH_SATISFIED_RATE',
]);

/** Metrics only the progressive-orientation analysis can evaluate. */
export const PROGRESSIVE_ONLY_METRICS: ReadonlySet<MetricKind> = new Set([
  'PROPOSAL_CHANGED',
  'WISH_PROFILE_DELTA',
  'WISH_COMPATIBILITY',
  'STATUS_DOWNGRADE',
  'WAITING',
  'UNTAPPED_PROFILE_GAP',
  'PERSISTENT_MISSING',
  'WISH_CHANGES',
  'PROPOSAL_CHANGE_RATE',
]);

/** Metrics only the educational-organization analysis can evaluate. */
export const ORGANIZATION_ONLY_METRICS: ReadonlySet<MetricKind> = new Set([
  'PROMOTION_GAP',
  'EXPECTED_REPEAT',
  'EXPECTED_LEAVE',
  'REPEAT_COUNT',
  'AGE_MARGIN',
  'PROMOTION_RATE',
  'REPEAT_RATE',
  'LEAVE_RATE',
  'UNCLASSIFIED_RATE',
  'GROUP_SHORTFALL',
  'SEATLESS_STUDENTS',
  'AVERAGE_GROUP_SIZE',
  'HEADCOUNT_CHANGE',
]);

/** The range a bound may take, by metric: averages and marks /20, progress ±20 points, rates %, ranks 1..10 / 0..10. */
export const METRIC_BOUND_RANGE: Record<MetricKind, { min: number; max: number }> = {
  SUBJECT_AVERAGE: { min: 0, max: 20 },
  GENERAL_AVERAGE: { min: 0, max: 20 },
  PROGRESS: { min: -20, max: 20 },
  PASS_RATE: { min: 0, max: 100 },
  WISH_PROFILE: { min: 0, max: 20 },
  WISH_PROFILE_RANK: { min: 1, max: 10 },
  GRANTED_WISH: { min: 0, max: 10 },
  WISH_SATISFIED_RATE: { min: 0, max: 100 },
  PROPOSAL_CHANGED: { min: 0, max: 1 },
  WISH_PROFILE_DELTA: { min: -20, max: 20 },
  WISH_COMPATIBILITY: { min: 0, max: 2 },
  STATUS_DOWNGRADE: { min: 0, max: 1 },
  WAITING: { min: 0, max: 1 },
  UNTAPPED_PROFILE_GAP: { min: -20, max: 20 },
  PERSISTENT_MISSING: { min: 0, max: 1 },
  WISH_CHANGES: { min: 0, max: 10 },
  PROPOSAL_CHANGE_RATE: { min: 0, max: 100 },
  PROMOTION_GAP: { min: -20, max: 20 },
  EXPECTED_REPEAT: { min: 0, max: 1 },
  EXPECTED_LEAVE: { min: 0, max: 1 },
  REPEAT_COUNT: { min: 0, max: 5 },
  AGE_MARGIN: { min: -10, max: 10 },
  PROMOTION_RATE: { min: 0, max: 100 },
  REPEAT_RATE: { min: 0, max: 100 },
  LEAVE_RATE: { min: 0, max: 100 },
  UNCLASSIFIED_RATE: { min: 0, max: 100 },
  GROUP_SHORTFALL: { min: 0, max: 50 },
  SEATLESS_STUDENTS: { min: 0, max: 500 },
  AVERAGE_GROUP_SIZE: { min: 0, max: 60 },
  HEADCOUNT_CHANGE: { min: -100, max: 100 },
};
export interface Bound {
  value: number;
  inclusive: boolean;
}
export interface Condition {
  metric: Metric;
  min?: Bound;
  max?: Bound;
}
export interface RuleLogic {
  combine: 'AND' | 'OR';
  conditions: Condition[];
}
type ValuesBySubject = Record<string, number | null | undefined>;

/** The values a rule is evaluated on; null or absent = no value (unknown). */
export interface MetricValues {
  subjects: ValuesBySubject;
  general: number | null;
  /** Change since the previous term; absent when the analysis has no previous term. */
  progress?: { general: number | null; subjects: ValuesBySubject };
  /** Pass rate in %; only groups have one. */
  passRate?: { general: number | null; subjects: ValuesBySubject };
  /** Profile average (/20) of wish N; null/absent if missing or vocational. */
  wishProfiles?: Record<number, number | null>;
  /** Rank of wish N's profile among the student's profiles (1..k); null/absent if missing or vocational. */
  wishProfileRanks?: Record<number, number | null>;
  /** Rank of the placed wish (0 = not placed); null/absent if unknown. */
  grantedWish?: number | null;
  /** Share of candidates whose wish N met its threshold, in %; groups only. */
  wishSatisfiedRates?: Record<number, number | null>;
  /** Progressive orientation metrics. */
  proposalChanged?: number | null;
  wishProfileDeltas?: Record<number, number | null>;
  wishCompatibility?: Record<number, number | null>;
  statusDowngrade?: number | null;
  waiting?: number | null;
  untappedProfileGap?: number | null;
  persistentMissing?: number | null;
  wishChanges?: number | null;
  proposalChangeRate?: number | null;
  /** Educational organization metrics. */
  organization?: Partial<
    Record<
      | 'PROMOTION_GAP'
      | 'EXPECTED_REPEAT'
      | 'EXPECTED_LEAVE'
      | 'REPEAT_COUNT'
      | 'AGE_MARGIN'
      | 'PROMOTION_RATE'
      | 'REPEAT_RATE'
      | 'LEAVE_RATE'
      | 'UNCLASSIFIED_RATE'
      | 'GROUP_SHORTFALL'
      | 'SEATLESS_STUDENTS'
      | 'AVERAGE_GROUP_SIZE'
      | 'HEADCOUNT_CHANGE',
      number | null
    >
  >;
}
export interface ValueInBand {
  metric: Metric;
  value: number | null;
  inBand: boolean | null;
}

const boundSchema = z.object({ value: z.number().finite(), inclusive: z.boolean() });
const subjectCode = z.string().min(1).max(10);
const wishRank = z.number().int().min(1).max(10);
export const conditionSchema = z
  .object({
    metric: z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('SUBJECT_AVERAGE'), subject: subjectCode }),
      z.object({ kind: z.literal('GENERAL_AVERAGE') }),
      z.object({ kind: z.literal('PROGRESS'), subject: subjectCode.optional() }),
      z.object({ kind: z.literal('PASS_RATE'), subject: subjectCode.optional() }),
      z.object({ kind: z.literal('WISH_PROFILE'), wish: wishRank }),
      z.object({ kind: z.literal('WISH_PROFILE_RANK'), wish: wishRank }),
      z.object({ kind: z.literal('GRANTED_WISH') }),
      z.object({ kind: z.literal('WISH_SATISFIED_RATE'), wish: wishRank }),
      z.object({ kind: z.literal('PROPOSAL_CHANGED') }),
      z.object({ kind: z.literal('WISH_PROFILE_DELTA'), wish: wishRank }),
      z.object({ kind: z.literal('WISH_COMPATIBILITY'), wish: wishRank }),
      z.object({ kind: z.literal('STATUS_DOWNGRADE') }),
      z.object({ kind: z.literal('WAITING') }),
      z.object({ kind: z.literal('UNTAPPED_PROFILE_GAP') }),
      z.object({ kind: z.literal('PERSISTENT_MISSING') }),
      z.object({ kind: z.literal('WISH_CHANGES') }),
      z.object({ kind: z.literal('PROPOSAL_CHANGE_RATE') }),
      z.object({ kind: z.literal('PROMOTION_GAP') }),
      z.object({ kind: z.literal('EXPECTED_REPEAT') }),
      z.object({ kind: z.literal('EXPECTED_LEAVE') }),
      z.object({ kind: z.literal('REPEAT_COUNT') }),
      z.object({ kind: z.literal('AGE_MARGIN') }),
      z.object({ kind: z.literal('PROMOTION_RATE') }),
      z.object({ kind: z.literal('REPEAT_RATE') }),
      z.object({ kind: z.literal('LEAVE_RATE') }),
      z.object({ kind: z.literal('UNCLASSIFIED_RATE') }),
      z.object({ kind: z.literal('GROUP_SHORTFALL') }),
      z.object({ kind: z.literal('SEATLESS_STUDENTS') }),
      z.object({ kind: z.literal('AVERAGE_GROUP_SIZE') }),
      z.object({ kind: z.literal('HEADCOUNT_CHANGE') }),
    ]),
    min: boundSchema.optional(),
    max: boundSchema.optional(),
  })
  .superRefine((c, ctx) => {
    if (!c.min && !c.max) ctx.addIssue({ code: 'custom', path: ['min'], message: 'BOUND_REQUIRED' });
    if (c.min && c.max && c.min.value > c.max.value) {
      ctx.addIssue({ code: 'custom', path: ['max'], message: 'MIN_ABOVE_MAX' });
    }
    const range = METRIC_BOUND_RANGE[c.metric.kind];
    for (const side of ['min', 'max'] as const) {
      const b = c[side];
      if (b && (b.value < range.min || b.value > range.max)) {
        ctx.addIssue({ code: 'custom', path: [side, 'value'], message: 'BOUND_OUT_OF_RANGE' });
      }
    }
  });

function pick(general: number | null | undefined, subjects: ValuesBySubject | undefined, subject?: string) {
  return subject === undefined ? general : subjects?.[subject];
}

function valueOf(metric: Metric, values: MetricValues): number | null {
  let v: number | null | undefined;
  switch (metric.kind) {
    case 'GENERAL_AVERAGE':
      v = values.general;
      break;
    case 'SUBJECT_AVERAGE':
      v = values.subjects[metric.subject];
      break;
    case 'PROGRESS':
      v = pick(values.progress?.general, values.progress?.subjects, metric.subject);
      break;
    case 'PASS_RATE':
      v = pick(values.passRate?.general, values.passRate?.subjects, metric.subject);
      break;
    case 'WISH_PROFILE':
      v = values.wishProfiles?.[metric.wish];
      break;
    case 'WISH_PROFILE_RANK':
      v = values.wishProfileRanks?.[metric.wish];
      break;
    case 'GRANTED_WISH':
      v = values.grantedWish;
      break;
    case 'WISH_SATISFIED_RATE':
      v = values.wishSatisfiedRates?.[metric.wish];
      break;
    case 'PROPOSAL_CHANGED':
      v = values.proposalChanged;
      break;
    case 'WISH_PROFILE_DELTA':
      v = values.wishProfileDeltas?.[metric.wish];
      break;
    case 'WISH_COMPATIBILITY':
      v = values.wishCompatibility?.[metric.wish];
      break;
    case 'STATUS_DOWNGRADE':
      v = values.statusDowngrade;
      break;
    case 'WAITING':
      v = values.waiting;
      break;
    case 'UNTAPPED_PROFILE_GAP':
      v = values.untappedProfileGap;
      break;
    case 'PERSISTENT_MISSING':
      v = values.persistentMissing;
      break;
    case 'WISH_CHANGES':
      v = values.wishChanges;
      break;
    case 'PROPOSAL_CHANGE_RATE':
      v = values.proposalChangeRate;
      break;
    case 'PROMOTION_GAP':
    case 'EXPECTED_REPEAT':
    case 'EXPECTED_LEAVE':
    case 'REPEAT_COUNT':
    case 'AGE_MARGIN':
    case 'PROMOTION_RATE':
    case 'REPEAT_RATE':
    case 'LEAVE_RATE':
    case 'UNCLASSIFIED_RATE':
    case 'GROUP_SHORTFALL':
    case 'SEATLESS_STUDENTS':
    case 'AVERAGE_GROUP_SIZE':
    case 'HEADCOUNT_CHANGE':
      v = values.organization?.[metric.kind];
      break;
  }
  return v === undefined || v === null || Number.isNaN(v) ? null : v;
}

/** True / false, or null when the mark is missing. */
export function evaluateCondition(c: Condition, values: MetricValues): boolean | null {
  const v = valueOf(c.metric, values);
  if (v === null) return null;
  if (c.min && (c.min.inclusive ? v < c.min.value : v <= c.min.value)) return false;
  if (c.max && (c.max.inclusive ? v > c.max.value : v >= c.max.value)) return false;
  return true;
}

/**
 * Three-valued AND / OR. OR: any true → match; else any unknown → null.
 * AND: any false → no match; else any unknown → null.
 */
export function evaluateRule(
  rule: RuleLogic,
  values: MetricValues,
): { match: boolean | null; values: ValueInBand[] } {
  const results = rule.conditions.map((c) => ({
    metric: c.metric,
    value: valueOf(c.metric, values),
    inBand: evaluateCondition(c, values),
  }));
  const states = results.map((r) => r.inBand);
  let match: boolean | null;
  if (rule.combine === 'OR') {
    match = states.includes(true) ? true : states.includes(null) ? null : false;
  } else {
    match = states.includes(false) ? false : states.includes(null) ? null : true;
  }
  return { match, values: results };
}

/** How the general average is named: «المعدل العام» (past schooling) or «معدل الفصل» (term analysis). */
export interface MetricLabelOptions {
  generalAr?: string;
}

export function metricNameAr(
  metric: Metric,
  subjectNamesAr: Record<string, string>,
  opts: MetricLabelOptions = {},
): string {
  const general = opts.generalAr ?? 'المعدل العام';
  const subjectName = (code: string) => subjectNamesAr[code] ?? code;
  switch (metric.kind) {
    case 'GENERAL_AVERAGE':
      return general;
    case 'SUBJECT_AVERAGE':
      return subjectName(metric.subject);
    case 'PROGRESS':
      return `تطور ${metric.subject === undefined ? general : subjectName(metric.subject)}`;
    case 'PASS_RATE':
      return metric.subject === undefined
        ? 'نسبة النجاح'
        : `نسبة النجاح في ${subjectName(metric.subject)}`;
    case 'WISH_PROFILE':
      return `معدل ملمح الرغبة ${metric.wish}`;
    case 'WISH_PROFILE_RANK':
      return `ترتيب ملمح الرغبة ${metric.wish}`;
    case 'GRANTED_WISH':
      return 'رتبة الرغبة الممنوحة';
    case 'WISH_SATISFIED_RATE':
      return `نسبة استيفاء الرغبة ${metric.wish}`;
    case 'PROPOSAL_CHANGED':
      return 'تغيّر الاقتراح';
    case 'WISH_PROFILE_DELTA':
      return `تطور ملمح الرغبة ${metric.wish}`;
    case 'WISH_COMPATIBILITY':
      return `توافق الرغبة ${metric.wish}`;
    case 'STATUS_DOWNGRADE':
      return 'الانتقال إلى إعادة أو مغادرة متوقعة';
    case 'WAITING':
      return 'في الانتظار';
    case 'UNTAPPED_PROFILE_GAP':
      return 'فارق القدرة غير المستغلة';
    case 'PERSISTENT_MISSING':
      return 'نقص مستمر في البيانات أو الرغبات';
    case 'WISH_CHANGES':
      return 'عدد تغييرات الرغبات';
    case 'PROPOSAL_CHANGE_RATE':
      return 'نسبة تغيّر الاقتراح';
    case 'PROMOTION_GAP':
      return 'الفارق عن معدل الانتقال';
    case 'EXPECTED_REPEAT':
      return 'إعادة متوقعة';
    case 'EXPECTED_LEAVE':
      return 'مغادرة متوقعة';
    case 'REPEAT_COUNT':
      return 'عدد الإعادات السابقة';
    case 'AGE_MARGIN':
      return 'السنوات المتبقية قبل سن الإعادة';
    case 'PROMOTION_RATE':
      return 'نسبة النجاح المتوقعة';
    case 'REPEAT_RATE':
      return 'نسبة الإعادة المتوقعة';
    case 'LEAVE_RATE':
      return 'نسبة المغادرة المتوقعة';
    case 'UNCLASSIFIED_RATE':
      return 'نسبة غير المصنّفين';
    case 'GROUP_SHORTFALL':
      return 'الأفواج الناقصة';
    case 'SEATLESS_STUDENTS':
      return 'التلاميذ دون مقعد';
    case 'AVERAGE_GROUP_SIZE':
      return 'متوسط الفوج بعد الفتح';
    case 'HEADCOUNT_CHANGE':
      return 'نسبة تغيّر التعداد';
  }
}

const num = (n: number) => String(Number(n.toFixed(2)));
const unit = (metric: Metric) =>
  metric.kind === 'PASS_RATE' ||
  metric.kind === 'WISH_SATISFIED_RATE' ||
  metric.kind === 'PROPOSAL_CHANGE_RATE' ||
  metric.kind === 'PROMOTION_RATE' ||
  metric.kind === 'REPEAT_RATE' ||
  metric.kind === 'LEAVE_RATE' ||
  metric.kind === 'UNCLASSIFIED_RATE' ||
  metric.kind === 'HEADCOUNT_CHANGE'
    ? '%'
    : '';

/** A value as the "why" line shows it: `12.50`, `+1.25` / `-2.00` for progress/deltas, `45.5%` for a rate, `1` for counts/ranks. */
export function formatMetricValue(metric: Metric, value: number): string {
  if (
    metric.kind === 'PROGRESS' ||
    metric.kind === 'WISH_PROFILE_DELTA' ||
    metric.kind === 'UNTAPPED_PROFILE_GAP' ||
    metric.kind === 'PROMOTION_GAP'
  ) {
    return `${value > 0 ? '+' : ''}${value.toFixed(2)}`;
  }
  if (
    metric.kind === 'PASS_RATE' ||
    metric.kind === 'WISH_SATISFIED_RATE' ||
    metric.kind === 'PROPOSAL_CHANGE_RATE' ||
    metric.kind === 'PROMOTION_RATE' ||
    metric.kind === 'REPEAT_RATE' ||
    metric.kind === 'LEAVE_RATE' ||
    metric.kind === 'UNCLASSIFIED_RATE' ||
    metric.kind === 'HEADCOUNT_CHANGE'
  ) {
    return `${num(value)}%`;
  }
  if (metric.kind === 'WISH_COMPATIBILITY') {
    if (value === 2) return 'توافق كلي';
    if (value === 1) return 'توافق جزئي';
    if (value === 0) return 'لا يوجد توافق';
    return num(value);
  }
  if (
    metric.kind === 'WISH_PROFILE_RANK' ||
    metric.kind === 'GRANTED_WISH' ||
    metric.kind === 'PROPOSAL_CHANGED' ||
    metric.kind === 'STATUS_DOWNGRADE' ||
    metric.kind === 'WAITING' ||
    metric.kind === 'PERSISTENT_MISSING' ||
    metric.kind === 'WISH_CHANGES' ||
    metric.kind === 'EXPECTED_REPEAT' ||
    metric.kind === 'EXPECTED_LEAVE' ||
    metric.kind === 'REPEAT_COUNT' ||
    metric.kind === 'AGE_MARGIN' ||
    metric.kind === 'GROUP_SHORTFALL' ||
    metric.kind === 'SEATLESS_STUDENTS' ||
    metric.kind === 'AVERAGE_GROUP_SIZE'
  ) {
    return num(value);
  }
  return value.toFixed(2);
}

/** `10 < الرياضيات ≤ 14 أو 10 < العربية ≤ 14` */
export function formatCondition(
  c: Condition,
  subjectNamesAr: Record<string, string>,
  opts: MetricLabelOptions = {},
): string {
  const name = metricNameAr(c.metric, subjectNamesAr, opts);
  const u = unit(c.metric);
  const left = c.min ? `${num(c.min.value)}${u} ${c.min.inclusive ? '≤' : '<'} ` : '';
  const right = c.max ? ` ${c.max.inclusive ? '≤' : '<'} ${num(c.max.value)}${u}` : '';
  return `${left}${name}${right}`;
}

export function formatRule(
  rule: RuleLogic,
  subjectNamesAr: Record<string, string>,
  opts: MetricLabelOptions = {},
): string {
  return rule.conditions
    .map((c) => formatCondition(c, subjectNamesAr, opts))
    .join(rule.combine === 'OR' ? ' أو ' : ' و ');
}
