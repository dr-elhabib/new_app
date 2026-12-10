import { describe, expect, it } from 'vitest';
import { buildOrganizationRows, parseRowKey, rowKey } from './rows';

const MIDDLE_LEVELS = [
  { code: '1AM', orderIndex: 1, nameAr: 'الأولى متوسط' },
  { code: '2AM', orderIndex: 2, nameAr: 'الثانية متوسط' },
  { code: '3AM', orderIndex: 3, nameAr: 'الثالثة متوسط' },
  { code: '4AM', orderIndex: 4, nameAr: 'الرابعة متوسط' },
];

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
  { code: 'ESP', streamCode: 'LE', nameAr: 'الإسبانية', orderIndex: 2 },
];

describe('organization rows', () => {
  it('builds row keys and parses them', () => {
    expect(rowKey('2AM', null, null)).toBe('2AM||');
    expect(rowKey('1AS', 'ST', null)).toBe('1AS|ST|');
    expect(rowKey('2AS', 'TM', 'ENG_CIV')).toBe('2AS|TM|ENG_CIV');
    expect(parseRowKey('2AS|TM|ENG_CIV')).toEqual({
      levelCode: '2AS',
      streamCode: 'TM',
      specialtyCode: 'ENG_CIV',
    });
    expect(parseRowKey('2AM||')).toEqual({
      levelCode: '2AM',
      streamCode: null,
      specialtyCode: null,
    });
  });

  it('middle: one row per level 1AM..4AM in order, keys 1AM||..4AM||', () => {
    const rows = buildOrganizationRows({
      schoolType: 'MIDDLE',
      levels: MIDDLE_LEVELS,
      streams: [],
      specialties: [],
      classes: [{ levelCode: '1AM', streamCode: null, specialtyCode: null }],
      offeredSpecialtyCodes: [],
      extraRows: [],
    });

    expect(rows.map((r) => r.key)).toEqual(['1AM||', '2AM||', '3AM||', '4AM||']);
    expect(rows.map((r) => r.isEntryLevel)).toEqual([true, false, false, false]);
    expect(rows.map((r) => r.isTopLevel)).toEqual([false, false, false, true]);
    expect(rows[0]!.hasClassToday).toBe(true);
    expect(rows[1]!.hasClassToday).toBe(false);
  });

  it('secondary: 1AS has ST and L; 2AS/3AS have SE, M, GE, LP and offered specialties of TM/LE without bare TM/LE', () => {
    const rows = buildOrganizationRows({
      schoolType: 'SECONDARY',
      levels: SECONDARY_LEVELS,
      streams: SECONDARY_STREAMS,
      specialties: SPECIALTIES,
      classes: [],
      offeredSpecialtyCodes: ['ENG_CIV', 'GER'],
      extraRows: [],
    });

    expect(rows.map((r) => r.key)).toEqual([
      '1AS|ST|',
      '1AS|L|',
      '2AS|SE|',
      '2AS|M|',
      '2AS|GE|',
      '2AS|LP|',
      '2AS|TM|ENG_CIV',
      '2AS|LE|GER',
      '3AS|SE|',
      '3AS|M|',
      '3AS|GE|',
      '3AS|LP|',
      '3AS|TM|ENG_CIV',
      '3AS|LE|GER',
    ]);
  });

  it('an unoffered specialty with no class has no row; one with a class today has a row', () => {
    const rows = buildOrganizationRows({
      schoolType: 'SECONDARY',
      levels: SECONDARY_LEVELS,
      streams: SECONDARY_STREAMS,
      specialties: SPECIALTIES,
      classes: [{ levelCode: '3AS', streamCode: 'TM', specialtyCode: 'ENG_ELEC' }],
      offeredSpecialtyCodes: ['ENG_CIV'],
      extraRows: [],
    });

    const keys = rows.map((r) => r.key);
    expect(keys).not.toContain('2AS|TM|ENG_ELEC');
    expect(keys).toContain('3AS|TM|ENG_ELEC');
    expect(rows.find((r) => r.key === '3AS|TM|ENG_ELEC')?.hasClassToday).toBe(true);
  });

  it('extraRows adds a row with hasClassToday false', () => {
    const rows = buildOrganizationRows({
      schoolType: 'SECONDARY',
      levels: SECONDARY_LEVELS,
      streams: SECONDARY_STREAMS,
      specialties: SPECIALTIES,
      classes: [],
      offeredSpecialtyCodes: ['ENG_CIV'],
      extraRows: ['2AS|TM|ENG_ELEC'],
    });

    const added = rows.find((r) => r.key === '2AS|TM|ENG_ELEC');
    expect(added).toBeDefined();
    expect(added!.hasClassToday).toBe(false);
  });

  it('labels a specialty row «هندسة مدنية — تابعة لشعبة الهندسة»', () => {
    const rows = buildOrganizationRows({
      schoolType: 'SECONDARY',
      levels: SECONDARY_LEVELS,
      streams: SECONDARY_STREAMS,
      specialties: SPECIALTIES,
      classes: [],
      offeredSpecialtyCodes: ['ENG_CIV'],
      extraRows: [],
    });

    const row = rows.find((r) => r.key === '2AS|TM|ENG_CIV');
    expect(row?.labelAr).toBe('هندسة مدنية — تابعة لشعبة تقني رياضي');
  });
});
