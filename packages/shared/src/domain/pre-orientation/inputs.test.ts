import { describe, expect, it } from 'vitest';
import { samePreOrientationInputs } from './inputs';
import type { PreOrientationInput } from './types';

const input = (): PreOrientationInput => ({
  station: 'T1',
  schoolYearStartYear: 2026,
  subjectNamesAr: { MATH: 'الرياضيات' },
  curriculum: { '4AM|': [{ code: 'MATH', coefficient: 4 }] },
  options: [{ id: 1, levelCode: '4AM', sourceStreamCode: null, type: 'STREAM', nameAr: 'جذع مشترك علوم', orderIndex: 0 }],
  profiles: [{ optionId: 1, defaultThreshold: 10, subjects: [{ subjectCode: 'MATH', coefficient: 4 }] }],
  settings: { levelStreamRules: {}, targetStreams: {}, enabledUnofferedOptionIds: [] },
  students: [],
  overrides: [],
});

describe('samePreOrientationInputs', () => {
  it('ignores object key order', () => {
    const a = input();
    const reordered: PreOrientationInput = {
      overrides: [],
      students: [],
      settings: { enabledUnofferedOptionIds: [], targetStreams: {}, levelStreamRules: {} },
      profiles: [{ subjects: [{ coefficient: 4, subjectCode: 'MATH' }], defaultThreshold: 10, optionId: 1 }],
      options: a.options,
      curriculum: a.curriculum,
      subjectNamesAr: a.subjectNamesAr,
      schoolYearStartYear: 2026,
      station: 'T1',
    };
    expect(samePreOrientationInputs(a, reordered)).toBe(true);
  });

  it('ignores overrides', () => {
    const b = { ...input(), overrides: [{ studentId: 1, phase: 'STATUS' as const, optionId: null, reasonAr: 'x' }] };
    expect(samePreOrientationInputs(input(), b)).toBe(true);
  });

  it('detects a changed value or array order', () => {
    expect(samePreOrientationInputs(input(), { ...input(), schoolYearStartYear: 2027 })).toBe(false);
    const two = { ...input(), options: [...input().options, { ...input().options[0]!, id: 2 }] };
    const swapped = { ...two, options: [...two.options].reverse() };
    expect(samePreOrientationInputs(two, swapped)).toBe(false);
  });
});
