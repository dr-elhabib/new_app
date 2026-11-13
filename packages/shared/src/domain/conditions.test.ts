import { describe, expect, it } from 'vitest';
import {
  type Condition,
  evaluateCondition,
  evaluateRule,
  formatRule,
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
