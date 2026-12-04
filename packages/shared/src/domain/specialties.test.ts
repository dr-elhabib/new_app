import { describe, expect, it } from 'vitest';
import {
  classNeedsSpecialty,
  detectSpecialty,
  formatClassLabelAr,
  type SpecialtyRef,
  unofferedSpecialtyMessage,
} from './specialties';

const CAT: SpecialtyRef[] = [
  {
    id: 1,
    code: 'ENG_CIV',
    streamCode: 'TM',
    nameAr: 'هندسة مدنية',
    nameVariants: ['هندسة مدنية', 'مدنية', 'ه م'],
  },
  {
    id: 2,
    code: 'ENG_ELEC',
    streamCode: 'TM',
    nameAr: 'هندسة كهربائية',
    nameVariants: ['هندسة كهربائية', 'كهربائية', 'كهرباء', 'ه ك'],
  },
  {
    id: 3,
    code: 'ENG_MEC',
    streamCode: 'TM',
    nameAr: 'هندسة ميكانيكية',
    nameVariants: ['هندسة ميكانيكية', 'ميكانيكية', 'ميكانيك', 'ه مك'],
  },
  {
    id: 4,
    code: 'ENG_PROC',
    streamCode: 'TM',
    nameAr: 'هندسة الطرائق',
    nameVariants: ['هندسة الطرائق', 'الطرائق', 'طرائق', 'ه ط'],
  },
  {
    id: 5,
    code: 'LE_DE',
    streamCode: 'LE',
    nameAr: 'اللغة الألمانية',
    nameVariants: ['ألمانية', 'المانية', 'الماني'],
  },
  {
    id: 6,
    code: 'LE_ES',
    streamCode: 'LE',
    nameAr: 'اللغة الإسبانية',
    nameVariants: ['إسبانية', 'اسبانية', 'اسباني'],
  },
  {
    id: 7,
    code: 'LE_IT',
    streamCode: 'LE',
    nameAr: 'اللغة الإيطالية',
    nameVariants: ['إيطالية', 'ايطالية', 'ايطالي'],
  },
];

describe('detectSpecialty', () => {
  it('detects ENG_ELEC from abbreviation', () => {
    expect(detectSpecialty('2 ث ت ر ه ك 1', CAT, 'TM')?.code).toBe('ENG_ELEC');
  });

  it('detects ENG_CIV from full Arabic name', () => {
    expect(detectSpecialty('ثانية ثانوي تقني رياضي هندسة مدنية 2', CAT, 'TM')?.code).toBe('ENG_CIV');
  });

  it('detects LE_DE for LE stream', () => {
    expect(detectSpecialty('2 ث لغات أجنبية المانية 1', CAT, 'LE')?.code).toBe('LE_DE');
  });

  it('returns null when no specialty word is present', () => {
    expect(detectSpecialty('2 ث ت ر 1', CAT, 'TM')).toBeNull();
  });

  it('returns null when label matches multiple specialties (ambiguous)', () => {
    expect(detectSpecialty('2 ث ت ر مدنية كهربائية 1', CAT, 'TM')).toBeNull();
  });

  it('returns null when specialty belongs to another stream', () => {
    expect(detectSpecialty('2 ث ع ت المانية 1', CAT, 'SE')).toBeNull();
  });

  it('returns null on empty label or null streamCode', () => {
    expect(detectSpecialty('', CAT, 'TM')).toBeNull();
    expect(detectSpecialty('2 ث ت ر ه ك 1', CAT, null)).toBeNull();
  });
});

describe('classNeedsSpecialty', () => {
  it('is true only for 2AS/3AS classes of the TM and LE streams', () => {
    expect(classNeedsSpecialty('2AS-TM1')).toBe(true);
    expect(classNeedsSpecialty('3AS-LE2')).toBe(true);
    expect(classNeedsSpecialty('1AS-ST1')).toBe(false);
    expect(classNeedsSpecialty('2AS-SE1')).toBe(false);
    expect(classNeedsSpecialty('4AM1')).toBe(false);
    expect(classNeedsSpecialty('')).toBe(false);
  });
});

describe('formatClassLabelAr', () => {
  it('appends the specialty after the class name when there is one', () => {
    expect(formatClassLabelAr('1AM1', null)).toBe('أولى متوسط 1');
    expect(formatClassLabelAr('2AS-TM1', 'هندسة كهربائية')).toMatch(/ · هندسة كهربائية$/);
  });
});

describe('unofferedSpecialtyMessage', () => {
  it('uses the exact notice text', () => {
    expect(unofferedSpecialtyMessage('هندسة مدنية', '2AS-TM2')).toBe(
      'التخصص «هندسة مدنية» (القسم 2AS-TM2) غير موجود في التخصصات المتوفرة في المؤسسة، يجب إضافته',
    );
  });
});
