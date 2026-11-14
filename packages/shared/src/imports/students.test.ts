import { describe, expect, it } from 'vitest';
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
});
