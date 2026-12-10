import { describe, expect, it } from 'vitest';
import { applyExamPassRate, classifyPromotion, spreadUnknown } from './classify';

describe('classifyPromotion & spreadUnknown & applyExamPassRate', () => {
  const rule = { admissionAverage: 10, maxAge: 17, maxRepeats: 1 };

  it('average null -> UNKNOWN, never REPEAT', () => {
    expect(
      classifyPromotion({ average: null, ageAtReference: 16, repeatCount: 0, rule }),
    ).toBe('UNKNOWN');
  });

  it('average 10 with admission 10 -> PASS', () => {
    expect(
      classifyPromotion({ average: 10, ageAtReference: 18, repeatCount: 2, rule }),
    ).toBe('PASS');
  });

  it('9.99 and age 17 <= maxAge 17 and repeats 0 < 1 -> REPEAT', () => {
    expect(
      classifyPromotion({ average: 9.99, ageAtReference: 17, repeatCount: 0, rule }),
    ).toBe('REPEAT');
  });

  it('9.99 and repeats 1 with maxRepeats 1 -> LEAVE', () => {
    expect(
      classifyPromotion({ average: 9.99, ageAtReference: 16, repeatCount: 1, rule }),
    ).toBe('LEAVE');
  });

  it('9.99 and age 18 > maxAge 17 -> LEAVE', () => {
    expect(
      classifyPromotion({ average: 9.99, ageAtReference: 18, repeatCount: 0, rule }),
    ).toBe('LEAVE');
  });

  it('spreadUnknown({ pass: 6, repeat: 3, leave: 1, unknown: 10 }) -> { pass: 12, repeat: 6, leave: 2 }', () => {
    expect(spreadUnknown({ pass: 6, repeat: 3, leave: 1, unknown: 10 })).toEqual({
      pass: 12,
      repeat: 6,
      leave: 2,
    });
  });

  it('spreadUnknown({ pass: 0, repeat: 0, leave: 0, unknown: 4 }) -> { pass: 0, repeat: 4, leave: 0 }', () => {
    expect(spreadUnknown({ pass: 0, repeat: 0, leave: 0, unknown: 4 })).toEqual({
      pass: 0,
      repeat: 4,
      leave: 0,
    });
  });

  it('applyExamPassRate({ pass: 50, repeat: 30, leave: 20 }, 60) -> { pass: 60, repeat: 24, leave: 16 }', () => {
    expect(applyExamPassRate({ pass: 50, repeat: 30, leave: 20 }, 60)).toEqual({
      pass: 60,
      repeat: 24,
      leave: 16,
    });
  });
});
