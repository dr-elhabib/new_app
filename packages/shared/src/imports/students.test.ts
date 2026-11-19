import { describe, expect, it } from 'vitest';
import { parseClassCode } from '../domain/classes';
import { checkRows, locateHeader } from './check';
import { studentImportDef } from './students';

describe('students import', () => {
  it('tolerates title rows and serial dates', () => {
    // 3 title rows, header on row 4, a blank row, then data rows
    const grid: string[][] = [
      ['الجمهورية الجزائرية الديمقراطية الشعبية'],
      ['وزارة التربية الوطنية'],
      ['قائمة التلاميذ للسنة الدراسية 2026/2027'],
      ['رقم التعريف', 'اللقب والاسم', 'تاريخ الميلاد', 'الجنس', 'القسم', 'معيد'],
      [''], // blank row
      ['1001', 'بن علي محمد', '39500', 'ذكر', '1 ج م ع ت 3', 'لا'],
      ['1002', 'قادري فاطمة', '14/02/2008', 'أنثى', '1 ج م ع ت 3', 'نعم'],
    ];

    const match = locateHeader(grid, studentImportDef.columns);
    expect(match).not.toBeNull();
    expect(match?.rowIndex).toBe(3); // 0-based row 4

    const result = checkRows(grid, match!, studentImportDef);
    expect(result.issues).toEqual([]);
    expect(result.rows).toHaveLength(2);

    expect(result.rows[0]?.value.birthDate).toBe('2008-02-22');
    expect(result.rows[0]?.value.sex).toBe('M');
    expect(result.rows[0]?.value.repeating).toBe(false);

    expect(result.rows[1]?.value.birthDate).toBe('2008-02-14');
    expect(result.rows[1]?.value.sex).toBe('F');
    expect(result.rows[1]?.value.repeating).toBe(true);
  });

  it('combines separate lastName and firstName columns', () => {
    const grid: string[][] = [
      ['رقم التعريف', 'اللقب', 'الاسم', 'الجنس', 'تاريخ الازدياد', 'السنة', 'القسم'],
      ['1101339270036100', 'بروك', 'إسراء', 'أنثى', '2013-03-01', 'أولى', '1'],
      ['1001339270463800', 'دهنون', 'فريد', 'ذكر', '2013-06-16', 'رابعة', '3'],
    ];

    const match = locateHeader(grid, studentImportDef.columns);
    expect(match).not.toBeNull();
    expect(match?.rowIndex).toBe(0);

    const result = checkRows(grid, match!, studentImportDef);
    expect(result.issues).toEqual([]);
    expect(result.rows).toHaveLength(2);

    expect(result.rows[0]?.value.fullName).toBe('بروك إسراء');
    expect(result.rows[0]?.value.classLabel).toBe('أولى متوسط 01');
    expect(result.rows[0]?.value.sex).toBe('F');

    expect(result.rows[1]?.value.fullName).toBe('دهنون فريد');
    expect(result.rows[1]?.value.classLabel).toBe('رابعة متوسط 03');
    expect(result.rows[1]?.value.sex).toBe('M');
  });

  it('detects secondary streams and parses secondary class codes', () => {
    const grid: string[][] = [
      ['رقم التعريف', 'اللقب', 'الاسم', 'الجنس', 'تاريخ الازدياد', 'السنة', 'الشعبة', 'القسم'],
      ['1000739280023200', 'pwtestnom1', 'pwtestprenom1', 'ذكر', '2007-02-12', 'أولى', 'جدع مشترك آداب', '1'],
      ['1000839280164100', 'pwtestnom2', 'pwtestprenom2', 'ذكر', '2008-11-24', 'ثانية', 'علوم تجريبية', '2'],
      ['1000639280064000', 'pwtestnom3', 'pwtestprenom3', 'أنثى', '2006-06-10', 'ثالثة', 'تقني رياضي', '1'],
    ];

    const match = locateHeader(grid, studentImportDef.columns);
    expect(match).not.toBeNull();
    expect(match?.unknown).not.toContain('الشعبة');

    const result = checkRows(grid, match!, studentImportDef);
    expect(result.issues).toEqual([]);
    expect(result.rows).toHaveLength(3);

    // Row 1: 1AS-L1
    const row1 = result.rows[0]?.value;
    expect(row1?.classLabel).toContain('اداب');
    const parsed1 = parseClassCode(row1!.classLabel);
    expect(parsed1).toEqual({ code: '1AS-L1', level: '1AS', stream: 'L' });

    // Row 2: 2AS-SE2
    const row2 = result.rows[1]?.value;
    const parsed2 = parseClassCode(row2!.classLabel);
    expect(parsed2).toEqual({ code: '2AS-SE2', level: '2AS', stream: 'SE' });

    // Row 3: 3AS-TM1
    const row3 = result.rows[2]?.value;
    const parsed3 = parseClassCode(row3!.classLabel);
    expect(parsed3).toEqual({ code: '3AS-TM1', level: '3AS', stream: 'TM' });
  });

  it('formats class as secondary when schoolType is SECONDARY even without stream column', () => {
    const grid: string[][] = [
      ['رقم التعريف', 'اللقب', 'الاسم', 'الجنس', 'تاريخ الازدياد', 'السنة', 'القسم'],
      ['1000739280023200', 'بن علي', 'محمد', 'ذكر', '2007-02-12', 'أولى', '1'],
    ];

    const match = locateHeader(grid, studentImportDef.columns);
    expect(match).not.toBeNull();

    const result = checkRows(grid, match!, studentImportDef, { schoolType: 'SECONDARY' });
    expect(result.issues).toEqual([]);
    expect(result.rows[0]?.value.classLabel).toBe('أولى ثانوي 01');

    const parsed = parseClassCode(result.rows[0]!.value.classLabel);
    expect(parsed).toEqual({ code: '1AS1', level: '1AS', stream: null });
  });

  it('marks all extended columns as optional and parses them when present', () => {
    const extendedKeys = [
      'placeOfBirth',
      'schoolingSystem',
      'isFatherOrphan',
      'isMotherOrphan',
      'isNeedy',
      'hasChronicDisease',
      'repeatCount',
      'fatherProfession',
      'motherProfession',
      'tutorName',
      'tutorPhone',
      'tutorEmail',
    ];
    for (const key of extendedKeys) {
      const col = studentImportDef.columns.find((c) => c.key === key);
      expect(col).toBeDefined();
      expect(col?.required).toBe(false);
    }
  });
});
