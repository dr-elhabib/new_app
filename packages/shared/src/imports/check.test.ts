import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { parseDecimal, parseDmyDate } from '../text/parse';
import { checkRows, locateHeader } from './check';
import type { ImportColumn, ImportDefinition } from './types';

const columns: ImportColumn[] = [
  { key: 'name', headers: ['الاسم واللقب', 'اللقب والاسم'], required: true },
  { key: 'birthDate', headers: ['تاريخ الميلاد'], required: true },
  { key: 'average', headers: ['المعدل', 'المعدل العام'], required: false },
];

interface TestPerson {
  name: string;
  birthDate: string;
  average?: number;
}

const testDef: ImportDefinition<TestPerson> = {
  kind: 'TEST_PEOPLE',
  columns,
  rowSchema: z.object({
    name: z.string().min(1, 'NAME_REQUIRED'),
    birthDate: z
      .preprocess((v) => parseDmyDate(v), z.string({ message: 'INVALID_DATE' }))
      .refine((v) => v !== null, 'INVALID_DATE'),
    average: z.preprocess((v) => parseDecimal(v), z.number().optional()).optional(),
  }),
};

describe('imports: locateHeader and checkRows', () => {
  it('finds header at row 5 (0-indexed 4), below 4 title rows', () => {
    const grid: string[][] = [
      ['الجمهورية الجزائرية'],
      ['وزارة التربية'],
      ['ثانوية الاختبار'],
      ['قائمة التلاميذ'],
      ['الاسم واللقب', 'تاريخ الميلاد', 'المعدل'],
      ['علي بن محمد', '12/05/2008', '14.5'],
    ];

    const match = locateHeader(grid, columns);
    expect(match).not.toBeNull();
    expect(match?.rowIndex).toBe(4);
    expect(match?.columnIndex.name).toBe(0);
    expect(match?.columnIndex.birthDate).toBe(1);
    expect(match?.columnIndex.average).toBe(2);
  });

  it('finds header with label written with alef/spacing variants', () => {
    const grid: string[][] = [
      ['الإسم  و  اللقب', 'تاريخ الميلاد'],
      ['فاطمة الزهراء', '15/09/2009'],
    ];

    const match = locateHeader(grid, columns);
    expect(match).not.toBeNull();
    expect(match?.rowIndex).toBe(0);
    expect(match?.columnIndex.name).toBe(0);
  });

  it('returns null if any required column is missing', () => {
    const grid: string[][] = [
      ['الاسم واللقب', 'المعدل'], // missing birthDate (required)
      ['أحمد', '15'],
    ];

    const match = locateHeader(grid, columns);
    expect(match).toBeNull();
  });

  it('ignores trailing empty rows and parses decimal 12,50 to 12.5', () => {
    const grid: string[][] = [
      ['الاسم واللقب', 'تاريخ الميلاد', 'المعدل'],
      ['كريم', '10/01/2008', '12,50'],
      ['', '', ''],
      ['   ', '', ''],
    ];

    const match = locateHeader(grid, columns)!;
    const { rows, issues } = checkRows(grid, match, testDef);

    expect(issues).toHaveLength(0);
    expect(rows).toHaveLength(1);
    expect(rows[0].value.name).toBe('كريم');
    expect(rows[0].value.average).toBe(12.5);
    expect(rows[0].row).toBe(2);
  });

  it('reports bad date with column birthDate and correct 1-based sheet row', () => {
    const grid: string[][] = [
      ['عنوان الجدول'],
      ['الاسم واللقب', 'تاريخ الميلاد', 'المعدل'], // row 2
      ['سارة', '31/02/2008', '16'], // row 3 (bad date!)
    ];

    const match = locateHeader(grid, columns)!;
    const { rows, issues } = checkRows(grid, match, testDef);

    expect(rows).toHaveLength(0);
    expect(issues).toHaveLength(1);
    expect(issues[0].row).toBe(3);
    expect(issues[0].column).toBe('birthDate');
    expect(issues[0].code).toBe('INVALID_DATE');
  });

  it('skips summary footer rows like معدلات المواد without reporting schema errors', () => {
    const gridWithFooter = [
      ['الاسم واللقب', 'تاريخ الميلاد', 'المعدل'],
      ['أحمد بن علي', '12/05/2008', '14.5'],
      ['معدلات المواد', '13.50', '0.00'],
    ];
    const match = locateHeader(gridWithFooter, columns)!;
    const { rows, issues } = checkRows(gridWithFooter, match, testDef);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.value.name).toBe('أحمد بن علي');
    expect(issues).toHaveLength(0);
  });
});
