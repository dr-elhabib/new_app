import { describe, expect, it } from 'vitest';
import type { Metric } from '../domain/conditions';
import {
  allowedMetricsForRule,
  analysisRuleInputSchema,
  STREAM_FIT_ALLOWED_TARGETS,
} from './analysis-rules';

const rule = (analysis: string, target: string, kind: 'PROGRESS' | 'PASS_RATE') => ({
  analysis,
  schoolType: 'MIDDLE',
  target,
  combine: 'AND',
  conditions: [{ metric: { kind }, max: { value: kind === 'PASS_RATE' ? 50 : -2, inclusive: true } }],
  diagnosisId: 1,
});

const streamFitRule = (analysis: string, target: string, metric: Metric, max = 10) => ({
  analysis,
  schoolType: 'SECONDARY',
  target,
  combine: 'AND',
  conditions: [{ metric, max: { value: max, inclusive: true } }],
  diagnosisId: 1,
});

const messages = (input: unknown) => {
  const r = analysisRuleInputSchema.safeParse(input);
  return r.success ? [] : r.error.issues.map((i) => i.message);
};

describe('analysisRuleInputSchema — term-only metrics (D8)', () => {
  it('refuses PROGRESS in a past-schooling rule', () => {
    expect(messages(rule('PAST_SCHOOLING', 'STUDENT', 'PROGRESS'))).toContain('METRIC_NOT_ALLOWED');
  });

  it('refuses PASS_RATE on a student rule, even in the term analysis', () => {
    expect(messages(rule('TERM_ANALYSIS', 'STUDENT', 'PASS_RATE'))).toContain('METRIC_NOT_ALLOWED');
  });

  it('accepts PASS_RATE on a class rule of the term analysis', () => {
    expect(analysisRuleInputSchema.safeParse(rule('TERM_ANALYSIS', 'CLASS', 'PASS_RATE')).success).toBe(true);
  });

  it('accepts PASS_RATE on a class rule of past schooling, but refuses it on a student rule', () => {
    expect(analysisRuleInputSchema.safeParse(rule('PAST_SCHOOLING', 'CLASS', 'PASS_RATE')).success).toBe(true);
    expect(messages(rule('PAST_SCHOOLING', 'STUDENT', 'PASS_RATE'))).toContain('METRIC_NOT_ALLOWED');
  });
});

describe('analysisRuleInputSchema — STREAM_FIT rules', () => {
  it('exposes the allowed STREAM_FIT targets', () => {
    expect(STREAM_FIT_ALLOWED_TARGETS).toEqual(['STUDENT', 'CLASS', 'LEVEL', 'STREAM']);
  });

  it('rejects STREAM_DISTRIBUTION as an analysis code', () => {
    expect(
      analysisRuleInputSchema.safeParse(streamFitRule('STREAM_DISTRIBUTION', 'STUDENT', { kind: 'GENERAL_AVERAGE' })).success,
    ).toBe(false);
  });

  it('rejects STREAM_FIT metrics on TERM_ANALYSIS and PAST_SCHOOLING', () => {
    const streamMetrics: Metric[] = [
      { kind: 'WISH_PROFILE', wish: 1 },
      { kind: 'WISH_PROFILE_RANK', wish: 1 },
      { kind: 'GRANTED_WISH' },
      { kind: 'WISH_SATISFIED_RATE', wish: 1 },
    ];
    for (const analysis of ['TERM_ANALYSIS', 'PAST_SCHOOLING']) {
      for (const metric of streamMetrics) {
        const target = metric.kind === 'WISH_SATISFIED_RATE' ? 'CLASS' : 'STUDENT';
        expect(messages(streamFitRule(analysis, target, metric, 5))).toContain('METRIC_NOT_ALLOWED');
      }
    }
  });

  it('rejects STREAM_FIT with target ESTABLISHMENT, SUBJECT, or PROFESSOR', () => {
    for (const target of ['ESTABLISHMENT', 'SUBJECT', 'PROFESSOR']) {
      expect(
        analysisRuleInputSchema.safeParse(streamFitRule('STREAM_FIT', target, { kind: 'GENERAL_AVERAGE' })).success,
      ).toBe(false);
    }
  });

  it('rejects WISH_SATISFIED_RATE on target STUDENT, but accepts it on CLASS, LEVEL, STREAM', () => {
    expect(
      messages(streamFitRule('STREAM_FIT', 'STUDENT', { kind: 'WISH_SATISFIED_RATE', wish: 1 }, 50)),
    ).toContain('METRIC_NOT_ALLOWED');

    for (const target of ['CLASS', 'LEVEL', 'STREAM']) {
      expect(
        analysisRuleInputSchema.safeParse(streamFitRule('STREAM_FIT', target, { kind: 'WISH_SATISFIED_RATE', wish: 1 }, 50)).success,
      ).toBe(true);
    }
  });

  it('accepts WISH_PROFILE, WISH_PROFILE_RANK, and GRANTED_WISH on STREAM_FIT STUDENT rules', () => {
    expect(
      analysisRuleInputSchema.safeParse(streamFitRule('STREAM_FIT', 'STUDENT', { kind: 'WISH_PROFILE', wish: 1 }, 12)).success,
    ).toBe(true);
    expect(
      analysisRuleInputSchema.safeParse(streamFitRule('STREAM_FIT', 'STUDENT', { kind: 'WISH_PROFILE_RANK', wish: 2 }, 3)).success,
    ).toBe(true);
    expect(
      analysisRuleInputSchema.safeParse(streamFitRule('STREAM_FIT', 'STUDENT', { kind: 'GRANTED_WISH' }, 2)).success,
    ).toBe(true);
  });
});

describe('PROGRESSIVE_ORIENTATION analysis rules', () => {
  it('rejects WISH_PROFILE_DELTA under STREAM_FIT and accepts it under PROGRESSIVE_ORIENTATION', () => {
    expect(
      messages(streamFitRule('STREAM_FIT', 'STUDENT', { kind: 'WISH_PROFILE_DELTA' as never, wish: 1 }, -1)),
    ).toContain('METRIC_NOT_ALLOWED');
    expect(
      analysisRuleInputSchema.safeParse(
        streamFitRule('PROGRESSIVE_ORIENTATION', 'STUDENT', { kind: 'WISH_PROFILE_DELTA' as never, wish: 1 }, -1),
      ).success,
    ).toBe(true);
  });

  it('rejects SUBJECT target under PROGRESSIVE_ORIENTATION', () => {
    expect(
      messages(streamFitRule('PROGRESSIVE_ORIENTATION', 'SUBJECT', { kind: 'GENERAL_AVERAGE' }, 10)),
    ).toContain('TARGET_NOT_ALLOWED');
  });
});

describe('EDUCATIONAL_ORGANIZATION analysis rules', () => {
  it('rejects WISH_PROFILE on STUDENT and GROUP_SHORTFALL on CLASS', () => {
    expect(
      messages(streamFitRule('EDUCATIONAL_ORGANIZATION', 'STUDENT', { kind: 'WISH_PROFILE', wish: 1 }, 10)),
    ).toContain('METRIC_NOT_ALLOWED');
    expect(
      messages(streamFitRule('EDUCATIONAL_ORGANIZATION', 'CLASS', { kind: 'GROUP_SHORTFALL' as never }, 2)),
    ).toContain('METRIC_NOT_ALLOWED');
  });

  it('rejects target SUBJECT', () => {
    expect(
      messages(streamFitRule('EDUCATIONAL_ORGANIZATION', 'SUBJECT', { kind: 'GENERAL_AVERAGE' }, 10)),
    ).toContain('TARGET_NOT_ALLOWED');
  });

  it('accepts GROUP_SHORTFALL on LEVEL and leaves TERM_ANALYSIS unchanged', () => {
    expect(
      analysisRuleInputSchema.safeParse({
        analysis: 'EDUCATIONAL_ORGANIZATION',
        schoolType: 'MIDDLE',
        target: 'LEVEL',
        combine: 'AND',
        conditions: [{ metric: { kind: 'GROUP_SHORTFALL' as never }, min: { value: 1, inclusive: true } }],
        diagnosisId: 1,
      }).success,
    ).toBe(true);
    expect(allowedMetricsForRule('TERM_ANALYSIS', 'CLASS')).toEqual([
      'GENERAL_AVERAGE',
      'SUBJECT_AVERAGE',
      'PROGRESS',
      'PASS_RATE',
    ]);
  });
});
