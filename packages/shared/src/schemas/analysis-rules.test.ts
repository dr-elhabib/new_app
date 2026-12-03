import { describe, expect, it } from 'vitest';
import { analysisRuleInputSchema } from './analysis-rules';

const rule = (analysis: string, target: string, kind: 'PROGRESS' | 'PASS_RATE') => ({
  analysis,
  schoolType: 'MIDDLE',
  target,
  combine: 'AND',
  conditions: [{ metric: { kind }, max: { value: kind === 'PASS_RATE' ? 50 : -2, inclusive: true } }],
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
