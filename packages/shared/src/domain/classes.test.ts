import { describe, expect, it } from 'vitest';
import { parseClassCode } from './classes';

describe('parseClassCode', () => {
  it('reads "1 ج م ع ت 3" as 1AS3 stream ST', () => {
    const res = parseClassCode('1 ج م ع ت 3');
    expect(res).not.toBeNull();
    expect(res?.code).toBe('1AS3');
    expect(res?.level).toBe('1AS');
    expect(res?.stream).toBe('ST');
  });

  it('reads "أولى ثانوي جذع مشترك علوم 3" as 1AS3', () => {
    const res = parseClassCode('أولى ثانوي جذع مشترك علوم 3');
    expect(res).not.toBeNull();
    expect(res?.code).toBe('1AS3');
    expect(res?.level).toBe('1AS');
  });

  it('reads "4 م 2" as 4AM2', () => {
    const res = parseClassCode('4 م 2');
    expect(res).not.toBeNull();
    expect(res?.code).toBe('4AM2');
    expect(res?.level).toBe('4AM');
  });

  it('reads direct code "1AS3"', () => {
    const res = parseClassCode('1AS3');
    expect(res).not.toBeNull();
    expect(res?.code).toBe('1AS3');
    expect(res?.level).toBe('1AS');
  });

  it('reads "أولى متوسط 01" as 1AM1 (strips leading zero)', () => {
    const res = parseClassCode('أولى متوسط 01');
    expect(res).not.toBeNull();
    expect(res?.code).toBe('1AM1');
    expect(res?.level).toBe('1AM');
  });

  it('reads "رابعة متوسط 03" as 4AM3', () => {
    const res = parseClassCode('رابعة متوسط 03');
    expect(res).not.toBeNull();
    expect(res?.code).toBe('4AM3');
    expect(res?.level).toBe('4AM');
  });

  it('returns null for unknown label "قسم مجهول"', () => {
    const res = parseClassCode('قسم مجهول');
    expect(res).toBeNull();
  });
});
