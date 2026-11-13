import { z } from 'zod';

/**
 * Average-band conditions shared by the analyses (decision 0.14): a band on one
 * subject's average or on the general average, combined with AND / OR. A missing
 * mark makes a condition unknown (`null`), never 0.
 */

export type Metric = { kind: 'SUBJECT_AVERAGE'; subject: string } | { kind: 'GENERAL_AVERAGE' };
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
/** The values a rule is evaluated on; null or absent = no mark. */
export interface MetricValues {
  subjects: Record<string, number | null | undefined>;
  general: number | null;
}
export interface ValueInBand {
  metric: Metric;
  value: number | null;
  inBand: boolean | null;
}

const boundSchema = z.object({ value: z.number().min(0).max(20), inclusive: z.boolean() });
export const conditionSchema = z
  .object({
    metric: z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('SUBJECT_AVERAGE'), subject: z.string().min(1).max(10) }),
      z.object({ kind: z.literal('GENERAL_AVERAGE') }),
    ]),
    min: boundSchema.optional(),
    max: boundSchema.optional(),
  })
  .superRefine((c, ctx) => {
    if (!c.min && !c.max) ctx.addIssue({ code: 'custom', path: ['min'], message: 'BOUND_REQUIRED' });
    if (c.min && c.max && c.min.value > c.max.value) {
      ctx.addIssue({ code: 'custom', path: ['max'], message: 'MIN_ABOVE_MAX' });
    }
  });

function valueOf(metric: Metric, values: MetricValues): number | null {
  const v = metric.kind === 'GENERAL_AVERAGE' ? values.general : values.subjects[metric.subject];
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

export function metricNameAr(metric: Metric, subjectNamesAr: Record<string, string>): string {
  return metric.kind === 'GENERAL_AVERAGE'
    ? 'المعدل العام'
    : (subjectNamesAr[metric.subject] ?? metric.subject);
}

const num = (n: number) => String(Number(n.toFixed(2)));

/** `10 < الرياضيات ≤ 14 أو 10 < العربية ≤ 14` */
export function formatCondition(c: Condition, subjectNamesAr: Record<string, string>): string {
  const name = metricNameAr(c.metric, subjectNamesAr);
  const left = c.min ? `${num(c.min.value)} ${c.min.inclusive ? '≤' : '<'} ` : '';
  const right = c.max ? ` ${c.max.inclusive ? '≤' : '<'} ${num(c.max.value)}` : '';
  return `${left}${name}${right}`;
}

export function formatRule(rule: RuleLogic, subjectNamesAr: Record<string, string>): string {
  return rule.conditions
    .map((c) => formatCondition(c, subjectNamesAr))
    .join(rule.combine === 'OR' ? ' أو ' : ' و ');
}
