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

    expect(result.rows[0]?.value.birthDate).toBe('2008-02-23');
    expect(result.rows[0]?.value.sex).toBe('M');
    expect(result.rows[0]?.value.repeating).toBe(false);

    expect(result.rows[1]?.value.birthDate).toBe('2008-02-14');
    expect(result.rows[1]?.value.sex).toBe('F');
    expect(result.rows[1]?.value.repeating).toBe(true);
  });
});
