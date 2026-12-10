import { describe, expect, it } from 'vitest';
import {
  type Condition,
  conditionSchema,
  evaluateCondition,
  evaluateRule,
  formatCondition,
  formatMetricValue,
  formatRule,
  metricNameAr,
  type MetricValues,
  type RuleLogic,
} from './conditions';

const band = (subject: string, min: number, max: number): Condition => ({
  metric: { kind: 'SUBJECT_AVERAGE', subject },
  min: { value: min, inclusive: false },
  max: { value: max, inclusive: true },
});

const marks = (m: Record<string, number | null>, general: number | null = null): MetricValues => ({
  subjects: m,
  general,
});

describe('evaluateCondition', () => {
  const c = band('MATH', 10, 14);

  it('10 is outside "10 <", 14 is inside "≤ 14", 14.01 is outside', () => {
    expect(evaluateCondition(c, marks({ MATH: 10 }))).toBe(false);
    expect(evaluateCondition(c, marks({ MATH: 10.01 }))).toBe(true);
    expect(evaluateCondition(c, marks({ MATH: 14 }))).toBe(true);
    expect(evaluateCondition(c, marks({ MATH: 14.01 }))).toBe(false);
  });

  it('a bound may be missing on either side', () => {
    const below: Condition = { metric: { kind: 'SUBJECT_AVERAGE', subject: 'MATH' }, max: { value: 10, inclusive: false } };
    const atLeast: Condition = { metric: { kind: 'GENERAL_AVERAGE' }, min: { value: 15, inclusive: true } };
    expect(evaluateCondition(below, marks({ MATH: 9.99 }))).toBe(true);
    expect(evaluateCondition(below, marks({ MATH: 10 }))).toBe(false);
    expect(evaluateCondition(atLeast, marks({}, 15))).toBe(true);
    expect(evaluateCondition(atLeast, marks({}, 14.99))).toBe(false);
  });

  it('a missing mark is unknown, not 0', () => {
    const below: Condition = { metric: { kind: 'SUBJECT_AVERAGE', subject: 'MATH' }, max: { value: 10, inclusive: false } };
    expect(evaluateCondition(below, marks({ MATH: null }))).toBeNull();
    expect(evaluateCondition(below, marks({}))).toBeNull();
    expect(evaluateCondition({ metric: { kind: 'GENERAL_AVERAGE' }, max: { value: 10, inclusive: false } }, marks({}, null))).toBeNull();
  });
});

describe('evaluateRule', () => {
  const or: RuleLogic = { combine: 'OR', conditions: [band('MATH', 10, 14), band('AR', 10, 14)] };
  const and: RuleLogic = { ...or, combine: 'AND' };

  it('OR matches when one subject is in the band', () => {
    expect(evaluateRule(or, marks({ MATH: 12, AR: 9 })).match).toBe(true);
    expect(evaluateRule(or, marks({ MATH: 8, AR: 9 })).match).toBe(false);
  });

  it('AND needs every subject in the band', () => {
    expect(evaluateRule(and, marks({ MATH: 12, AR: 13 })).match).toBe(true);
    expect(evaluateRule(and, marks({ MATH: 12, AR: 9 })).match).toBe(false);
  });

  it('missing marks: OR with a known match still matches; AND with a known miss does not; otherwise no data', () => {
    expect(evaluateRule(or, marks({ MATH: 12, AR: null })).match).toBe(true);
    expect(evaluateRule(or, marks({ MATH: 8, AR: null })).match).toBeNull();
    expect(evaluateRule(and, marks({ MATH: 8, AR: null })).match).toBe(false);
    expect(evaluateRule(and, marks({ MATH: 12, AR: null })).match).toBeNull();
  });

  it('reports each value against its band', () => {
    expect(evaluateRule(or, marks({ MATH: 12.5, AR: 9 })).values).toEqual([
      { metric: { kind: 'SUBJECT_AVERAGE', subject: 'MATH' }, value: 12.5, inBand: true },
      { metric: { kind: 'SUBJECT_AVERAGE', subject: 'AR' }, value: 9, inBand: false },
    ]);
  });
});

describe('formatRule', () => {
  const names = { MATH: 'الرياضيات', AR: 'العربية' };

  it('prints bands joined by أو / و', () => {
    const or: RuleLogic = { combine: 'OR', conditions: [band('MATH', 10, 14), band('AR', 10, 14)] };
    expect(formatRule(or, names)).toBe('10 < الرياضيات ≤ 14 أو 10 < العربية ≤ 14');
    expect(formatRule({ ...or, combine: 'AND' }, names)).toBe('10 < الرياضيات ≤ 14 و 10 < العربية ≤ 14');
  });

  it('prints one-sided bands and the general average', () => {
    expect(
      formatRule(
        { combine: 'AND', conditions: [{ metric: { kind: 'GENERAL_AVERAGE' }, min: { value: 15, inclusive: true } }] },
        names,
      ),
    ).toBe('15 ≤ المعدل العام');
    expect(
      formatRule(
        { combine: 'AND', conditions: [{ metric: { kind: 'SUBJECT_AVERAGE', subject: 'MATH' }, max: { value: 10, inclusive: false } }] },
        names,
      ),
    ).toBe('الرياضيات < 10');
  });
});

describe('term-analysis metrics (D8)', () => {
  it('PROGRESS and PASS_RATE read their own values; absent = unknown', () => {
    const v: MetricValues = {
      subjects: {},
      general: 12,
      progress: { general: -2.5, subjects: { MATH: 1 } },
      passRate: { general: 40, subjects: {} },
    };
    expect(evaluateCondition({ metric: { kind: 'PROGRESS' }, max: { value: -2, inclusive: true } }, v)).toBe(true);
    expect(
      evaluateCondition({ metric: { kind: 'PROGRESS', subject: 'MATH' }, min: { value: 0, inclusive: false } }, v),
    ).toBe(true);
    expect(evaluateCondition({ metric: { kind: 'PASS_RATE' }, max: { value: 50, inclusive: false } }, v)).toBe(true);
    expect(
      evaluateCondition({ metric: { kind: 'PROGRESS' }, max: { value: -2, inclusive: true } }, { subjects: {}, general: 12 }),
    ).toBeNull();
  });

  it('bounds are checked against each metric range', () => {
    expect(conditionSchema.safeParse({ metric: { kind: 'PROGRESS' }, max: { value: -3, inclusive: true } }).success).toBe(true);
    expect(conditionSchema.safeParse({ metric: { kind: 'PASS_RATE' }, max: { value: 60, inclusive: false } }).success).toBe(true);
    expect(
      conditionSchema.safeParse({ metric: { kind: 'GENERAL_AVERAGE' }, max: { value: 21, inclusive: false } }).success,
    ).toBe(false);
  });

  it('labels and formats the new metrics', () => {
    expect(formatCondition({ metric: { kind: 'PASS_RATE' }, max: { value: 50, inclusive: false } }, {})).toBe(
      'نسبة النجاح < 50%',
    );
    expect(
      formatCondition({ metric: { kind: 'GENERAL_AVERAGE' }, max: { value: 10, inclusive: false } }, {}, {
        generalAr: 'معدل الفصل',
      }),
    ).toBe('معدل الفصل < 10');
    expect(formatMetricValue({ kind: 'PROGRESS' }, -2)).toBe('-2.00');
  });
});

describe('STREAM_FIT (pre-orientation) metrics', () => {
  it('evaluates WISH_PROFILE, WISH_PROFILE_RANK, GRANTED_WISH, and WISH_SATISFIED_RATE', () => {
    const v: MetricValues = {
      subjects: {},
      general: 13.5,
      wishProfiles: { 1: 14.25, 2: null },
      wishProfileRanks: { 1: 1, 2: 2 },
      grantedWish: 1,
      wishSatisfiedRates: { 1: 68.5 },
    };
    expect(
      evaluateCondition({ metric: { kind: 'WISH_PROFILE', wish: 1 }, min: { value: 14, inclusive: true } }, v),
    ).toBe(true);
    expect(
      evaluateCondition({ metric: { kind: 'WISH_PROFILE_RANK', wish: 2 }, max: { value: 2, inclusive: true } }, v),
    ).toBe(true);
    expect(
      evaluateCondition({ metric: { kind: 'GRANTED_WISH' }, min: { value: 1, inclusive: true }, max: { value: 1, inclusive: true } }, v),
    ).toBe(true);
    expect(
      evaluateCondition({ metric: { kind: 'WISH_SATISFIED_RATE', wish: 1 }, min: { value: 50, inclusive: true } }, v),
    ).toBe(true);
  });

  it('missing or vocational wish evaluates to null (never 0), while grantedWish = 0 evaluates as 0', () => {
    const v: MetricValues = {
      subjects: {},
      general: 11,
      wishProfiles: { 1: null },
      wishProfileRanks: {},
      grantedWish: 0,
      wishSatisfiedRates: {},
    };
    expect(
      evaluateCondition({ metric: { kind: 'WISH_PROFILE', wish: 1 }, max: { value: 10, inclusive: true } }, v),
    ).toBeNull();
    expect(
      evaluateCondition({ metric: { kind: 'WISH_PROFILE', wish: 3 }, max: { value: 10, inclusive: true } }, v),
    ).toBeNull();
    expect(
      evaluateCondition({ metric: { kind: 'WISH_PROFILE_RANK', wish: 1 }, max: { value: 1, inclusive: true } }, v),
    ).toBeNull();
    expect(
      evaluateCondition({ metric: { kind: 'WISH_SATISFIED_RATE', wish: 2 }, max: { value: 50, inclusive: true } }, v),
    ).toBeNull();
    expect(
      evaluateCondition({ metric: { kind: 'GRANTED_WISH' }, max: { value: 0, inclusive: true } }, v),
    ).toBe(true);
    expect(
      evaluateCondition({ metric: { kind: 'GRANTED_WISH' }, max: { value: 0, inclusive: true } }, { subjects: {}, general: 11 }),
    ).toBeNull();
  });

  it('conditionSchema enforces bounds for STREAM_FIT metrics', () => {
    expect(
      conditionSchema.safeParse({ metric: { kind: 'WISH_PROFILE_RANK', wish: 1 }, min: { value: 0, inclusive: true } }).success,
    ).toBe(false);
    expect(
      conditionSchema.safeParse({ metric: { kind: 'GRANTED_WISH' }, min: { value: -1, inclusive: true } }).success,
    ).toBe(false);
    expect(
      conditionSchema.safeParse({ metric: { kind: 'WISH_PROFILE', wish: 1 }, max: { value: 21, inclusive: true } }).success,
    ).toBe(false);
    expect(
      conditionSchema.safeParse({ metric: { kind: 'WISH_SATISFIED_RATE', wish: 1 }, max: { value: 101, inclusive: true } }).success,
    ).toBe(false);

    expect(
      conditionSchema.safeParse({ metric: { kind: 'WISH_PROFILE_RANK', wish: 2 }, min: { value: 1, inclusive: true }, max: { value: 10, inclusive: true } }).success,
    ).toBe(true);
    expect(
      conditionSchema.safeParse({ metric: { kind: 'GRANTED_WISH' }, min: { value: 0, inclusive: true }, max: { value: 10, inclusive: true } }).success,
    ).toBe(true);
    expect(
      conditionSchema.safeParse({ metric: { kind: 'WISH_PROFILE', wish: 1 }, min: { value: 0, inclusive: true }, max: { value: 20, inclusive: true } }).success,
    ).toBe(true);
    expect(
      conditionSchema.safeParse({ metric: { kind: 'WISH_SATISFIED_RATE', wish: 1 }, min: { value: 0, inclusive: true }, max: { value: 100, inclusive: true } }).success,
    ).toBe(true);
  });

  it('formats STREAM_FIT metric values and conditions', () => {
    expect(formatCondition({ metric: { kind: 'WISH_SATISFIED_RATE', wish: 1 }, max: { value: 50, inclusive: false } }, {})).toBe(
      'نسبة استيفاء الرغبة 1 < 50%',
    );
    expect(formatMetricValue({ kind: 'WISH_PROFILE', wish: 1 }, 14.5)).toBe('14.50');
    expect(formatMetricValue({ kind: 'WISH_PROFILE_RANK', wish: 1 }, 2)).toBe('2');
    expect(formatMetricValue({ kind: 'GRANTED_WISH' }, 0)).toBe('0');
    expect(formatMetricValue({ kind: 'WISH_SATISFIED_RATE', wish: 1 }, 65.5)).toBe('65.5%');
  });
});

describe('PROGRESSIVE_ORIENTATION metrics', () => {
  it('evaluates WISH_PROFILE_DELTA with true, false, and unknown on null', () => {
    const logic = {
      combine: 'AND' as const,
      conditions: [{ metric: { kind: 'WISH_PROFILE_DELTA' as const, wish: 1 }, max: { value: -1, inclusive: true } }],
    };
    expect(evaluateRule(logic, { subjects: {}, general: null, wishProfileDeltas: { 1: -1.5 } }).match).toBe(true);
    expect(evaluateRule(logic, { subjects: {}, general: null, wishProfileDeltas: { 1: null } }).match).toBeNull();
    expect(evaluateRule(logic, { subjects: {}, general: null, wishProfileDeltas: { 1: -0.5 } }).match).toBe(false);
  });

  it('evaluates PROPOSAL_CHANGED min 1 as 1=true, 0=false, null=unknown', () => {
    const logic = {
      combine: 'AND' as const,
      conditions: [{ metric: { kind: 'PROPOSAL_CHANGED' as const }, min: { value: 1, inclusive: true } }],
    };
    expect(evaluateRule(logic, { subjects: {}, general: null, proposalChanged: 1 }).match).toBe(true);
    expect(evaluateRule(logic, { subjects: {}, general: null, proposalChanged: 0 }).match).toBe(false);
    expect(evaluateRule(logic, { subjects: {}, general: null, proposalChanged: null }).match).toBeNull();
  });

  it('rejects out-of-range bounds on WISH_CHANGES and formats progressive labels', () => {
    expect(
      conditionSchema.safeParse({ metric: { kind: 'WISH_CHANGES' }, min: { value: 11, inclusive: true } }).success,
    ).toBe(false);
    expect(metricNameAr({ kind: 'WISH_PROFILE_DELTA', wish: 1 }, {})).toBe('تطور ملمح الرغبة 1');
    expect(formatCondition({ metric: { kind: 'WISH_PROFILE_DELTA', wish: 1 }, max: { value: -1, inclusive: true } }, {})).toBe(
      'تطور ملمح الرغبة 1 ≤ -1',
    );
  });
});

describe('EDUCATIONAL_ORGANIZATION metrics', () => {
  it('conditionSchema accepts PROMOTION_GAP [-1, 0) and rejects GROUP_SHORTFALL max 51', () => {
    expect(
      conditionSchema.safeParse({
        metric: { kind: 'PROMOTION_GAP' as never },
        min: { value: -1, inclusive: true },
        max: { value: 0, inclusive: false },
      }).success,
    ).toBe(true);

    const bad = conditionSchema.safeParse({
      metric: { kind: 'GROUP_SHORTFALL' as never },
      max: { value: 51, inclusive: true },
    });
    expect(bad.success).toBe(false);
    if (!bad.success) {
      expect(bad.error.issues[0]?.message).toBe('BOUND_OUT_OF_RANGE');
    }
  });
});
