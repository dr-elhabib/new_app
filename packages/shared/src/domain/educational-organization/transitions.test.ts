import { describe, expect, it } from 'vitest';
import { buildOrganizationRows } from './rows';
import { allowedTargets, nextLevelCode } from './transitions';

const SECONDARY_LEVELS = [
  { code: '1AS', orderIndex: 1, nameAr: 'الأولى ثانوي' },
  { code: '2AS', orderIndex: 2, nameAr: 'الثانية ثانوي' },
  { code: '3AS', orderIndex: 3, nameAr: 'الثالثة ثانوي' },
];

const SECONDARY_STREAMS = [
  { code: 'ST', nameAr: 'جذع مشترك علوم وتكنولوجيا' },
  { code: 'L', nameAr: 'جذع مشترك آداب' },
  { code: 'SE', nameAr: 'علوم تجريبية' },
  { code: 'M', nameAr: 'رياضيات' },
  { code: 'GE', nameAr: 'تسيير واقتصاد' },
  { code: 'LP', nameAr: 'آداب وفلسفة' },
  { code: 'TM', nameAr: 'تقني رياضي' },
  { code: 'LE', nameAr: 'لغات أجنبية' },
];

const SPECIALTIES = [
  { code: 'ENG_CIV', streamCode: 'TM', nameAr: 'هندسة مدنية', orderIndex: 1 },
  { code: 'ENG_ELEC', streamCode: 'TM', nameAr: 'هندسة كهربائية', orderIndex: 2 },
  { code: 'GER', streamCode: 'LE', nameAr: 'الألمانية', orderIndex: 1 },
];

describe('organization transitions', () => {
  const secRows = buildOrganizationRows({
    schoolType: 'SECONDARY',
    levels: SECONDARY_LEVELS,
    streams: SECONDARY_STREAMS,
    specialties: SPECIALTIES,
    classes: [],
    offeredSpecialtyCodes: ['ENG_CIV', 'GER'],
    extraRows: [],
  });

  it('nextLevelCode maps each level to the next or null', () => {
    expect(nextLevelCode('1AM')).toBe('2AM');
    expect(nextLevelCode('3AM')).toBe('4AM');
    expect(nextLevelCode('4AM')).toBeNull();
    expect(nextLevelCode('1AS')).toBe('2AS');
    expect(nextLevelCode('2AS')).toBe('3AS');
    expect(nextLevelCode('3AS')).toBeNull();
  });

  it('allowedTargets(1AS|ST|) = SE, M, GE and every TM specialty row present', () => {
    expect(allowedTargets('1AS|ST|', secRows)).toEqual([
      '2AS|SE|',
      '2AS|M|',
      '2AS|GE|',
      '2AS|TM|ENG_CIV',
    ]);
  });

  it('allowedTargets(1AS|L|) = LP and every LE specialty row present', () => {
    expect(allowedTargets('1AS|L|', secRows)).toEqual(['2AS|LP|', '2AS|LE|GER']);
  });

  it('allowedTargets(2AS|TM|ENG_CIV) = [3AS|TM|ENG_CIV]', () => {
    expect(allowedTargets('2AS|TM|ENG_CIV', secRows)).toEqual(['3AS|TM|ENG_CIV']);
  });

  it('allowedTargets of a top or middle row = []', () => {
    expect(allowedTargets('3AS|SE|', secRows)).toEqual([]);
    const midRows = buildOrganizationRows({
      schoolType: 'MIDDLE',
      levels: [
        { code: '1AM', orderIndex: 1, nameAr: 'الأولى متوسط' },
        { code: '2AM', orderIndex: 2, nameAr: 'الثانية متوسط' },
      ],
      streams: [],
      specialties: [],
      classes: [],
      offeredSpecialtyCodes: [],
      extraRows: [],
    });
    expect(allowedTargets('1AM||', midRows)).toEqual([]);
  });
});
