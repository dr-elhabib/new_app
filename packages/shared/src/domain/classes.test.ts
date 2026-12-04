import { describe, expect, it } from 'vitest';
import { formatClassCodeAr, formatLevelAr, formatStreamAr, parseClassCode } from './classes';

describe('parseClassCode', () => {
  it('reads "1 ج م ع ت 3" as 1AS-ST3 stream ST', () => {
    const res = parseClassCode('1 ج م ع ت 3');
    expect(res).not.toBeNull();
    expect(res?.code).toBe('1AS-ST3');
    expect(res?.level).toBe('1AS');
    expect(res?.stream).toBe('ST');
  });

  it('reads "أولى ثانوي جذع مشترك علوم 3" as 1AS-ST3', () => {
    const res = parseClassCode('أولى ثانوي جذع مشترك علوم 3');
    expect(res).not.toBeNull();
    expect(res?.code).toBe('1AS-ST3');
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

  it('generates distinct class codes for secondary streams and accepts جدع with د', () => {
    const res1 = parseClassCode('1جدع مشترك علوم وتكنولوجي 1');
    expect(res1).not.toBeNull();
    expect(res1?.stream).toBe('ST');
    expect(res1?.code).toBe('1AS-ST1');

    const res2 = parseClassCode('2 علوم تجريبية 1');
    const res3 = parseClassCode('2 تقني رياضي 1');
    expect(res2?.code).toBe('2AS-SE1');
    expect(res3?.code).toBe('2AS-TM1');
    expect(res2?.code).not.toBe(res3?.code);
  });

  it('returns null for unknown label "قسم مجهول"', () => {
    const res = parseClassCode('قسم مجهول');
    expect(res).toBeNull();
  });

  it.each([
    ['ثانية ثانوي تقني رياضي 1', '2AS-TM1'],
    ['ثانية ثانوي تقني رياضي هندسة كهربائية 1', '2AS-TM1'],
    ['2 ث ت ر ه ك 1', '2AS-TM1'],
    ['3 ث الهندسة هندسة مدنية 2', '3AS-TM2'],
    ['2 ث لغات أجنبية ألمانية 1', '2AS-LE1'],
    ['2 ث ل ا اسبانية 3', '2AS-LE3'],
  ])('parses %s with specialty words to %s', (raw, code) => {
    expect(parseClassCode(raw)?.code).toBe(code);
  });
});

describe('formatClassCodeAr', () => {
  it('formats middle school codes', () => {
    expect(formatClassCodeAr('1AM1')).toBe('أولى متوسط 1');
    expect(formatClassCodeAr('4AM3')).toBe('رابعة متوسط 3');
  });

  it('formats primary school codes', () => {
    expect(formatClassCodeAr('1AP2')).toBe('أولى ابتدائي 2');
    expect(formatClassCodeAr('5AP1')).toBe('خامسة ابتدائي 1');
  });

  it('formats secondary codes without stream', () => {
    expect(formatClassCodeAr('1AS3')).toBe('أولى ثانوي 3');
  });

  it('formats secondary codes with stream', () => {
    expect(formatClassCodeAr('1AS-ST1')).toBe('أولى ثانوي جذع مشترك علوم وتكنولوجيا 1');
    expect(formatClassCodeAr('2AS-SE1')).toBe('ثانية ثانوي علوم تجريبية 1');
    expect(formatClassCodeAr('3AS-LP2')).toBe('ثالثة ثانوي آداب وفلسفة 2');
  });

  it('returns unknown codes as-is', () => {
    expect(formatClassCodeAr('XYZ')).toBe('XYZ');
  });
});

describe('formatLevelAr', () => {
  it('formats level codes', () => {
    expect(formatLevelAr('1AM')).toBe('أولى متوسط');
    expect(formatLevelAr('4AM')).toBe('رابعة متوسط');
    expect(formatLevelAr('2AS')).toBe('ثانية ثانوي');
    expect(formatLevelAr('3AP')).toBe('ثالثة ابتدائي');
  });
});

describe('formatStreamAr', () => {
  it('formats stream codes into full Arabic names and falls back to unknown codes', () => {
    expect(formatStreamAr('ST')).toBe('جذع مشترك علوم وتكنولوجيا');
    expect(formatStreamAr('SE')).toBe('علوم تجريبية');
    expect(formatStreamAr('LP')).toBe('آداب وفلسفة');
    expect(formatStreamAr('UNKNOWN')).toBe('UNKNOWN');
  });

  it('labels TM as الهندسة', () => {
    expect(formatStreamAr('TM')).toBe('الهندسة');
    expect(formatClassCodeAr('2AS-TM1')).toBe('ثانية ثانوي الهندسة 1');
  });
});
