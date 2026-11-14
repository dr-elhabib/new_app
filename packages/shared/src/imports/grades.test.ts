import { describe, expect, it } from 'vitest';
import { checkRows, locateHeader } from './check';
import {
  extractSubjectColumns,
  gradeImportDef,
  parseGradeMark,
} from './grades';

describe('grades import domain', () => {
  it('grade import keeps 14,75 exactly -> 14.75; "غ" -> absent; 21 -> MARK_OUT_OF_RANGE', () => {
    // 14,75 decimal
    const r1 = parseGradeMark('14,75');
    expect(r1).toEqual({ mark: 14.75, isAbsent: false });

    // 14.75 decimal
    const r2 = parseGradeMark(14.75);
    expect(r2).toEqual({ mark: 14.75, isAbsent: false });

    // "غ" -> absent
    const rAbs = parseGradeMark('غ');
    expect(rAbs).toEqual({ mark: null, isAbsent: true });

    const rAbs2 = parseGradeMark('غائب');
    expect(rAbs2).toEqual({ mark: null, isAbsent: true });

    // 21 -> out of range
    const rOver = parseGradeMark('21');
    expect(rOver.error).toBe('MARK_OUT_OF_RANGE');

    // negative -> out of range
    const rNeg = parseGradeMark('-1');
    expect(rNeg.error).toBe('MARK_OUT_OF_RANGE');

    // 0 and 20 are valid boundaries
    expect(parseGradeMark(0)).toEqual({ mark: 0, isAbsent: false });
    expect(parseGradeMark(20)).toEqual({ mark: 20, isAbsent: false });

    // empty cell -> null, not absent
    expect(parseGradeMark('')).toEqual({ mark: null, isAbsent: false });
    expect(parseGradeMark(null)).toEqual({ mark: null, isAbsent: false });
  });

  it('subject headers are detected after the fixed columns, in any order', () => {
    const headers = ['اللقب والاسم', 'تاريخ الميلاد', 'الإعادة', 'الرياضيات', 'العلوم الفيزيائية'];
    const columnIndex = {
      fullName: 0,
      birthDate: 1,
      repeating: 2,
    };

    const subs = extractSubjectColumns(headers, columnIndex);
    expect(subs).toEqual([
      { colIndex: 3, header: 'الرياضيات' },
      { colIndex: 4, header: 'العلوم الفيزيائية' },
    ]);
  });

  it('extracts only columns for the requested term when sheet contains multi-term headers', () => {
    const headers = [
      'اللقب والاسم',
      'تاريخ الميلاد',
      'الرياضيات ف 1',
      'الرياضيات ف 2',
      'الرياضيات ف 3',
      'معدل الفصل 1',
      'معدل الفصل 2',
    ];
    const colIndex = { fullName: 0, birthDate: 1 };
    const t1Cols = extractSubjectColumns(headers, colIndex, 'T1');
    expect(t1Cols).toEqual([{ colIndex: 2, header: 'الرياضيات ف 1' }]);

    const t2Cols = extractSubjectColumns(headers, colIndex, 'T2');
    expect(t2Cols).toEqual([{ colIndex: 3, header: 'الرياضيات ف 2' }]);
  });
});

describe('grade files as the Ministry exports them (review finding C3)', () => {
  const grid: string[][] = [
    ['وزارة التربية الوطنية'],
    ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات', 'المعدل', 'ملاحظات'],
    ['أحمد بن علي', '2008-02-01', '14', '13,5', ''],
    ['', '', '', '', ''], // blank row inside the sheet
    ['سارة بن عمر', '2008-03-02', 'abc', '', ''],
    ['ياسين مرابط', '', '12', '', ''],
    ['', '', '', '', ''], // trailing formatted row
  ];
  const header = () => locateHeader(grid, gradeImportDef.columns)!;

  it('blank rows are ignored, not reported as missing names', () => {
    const { rows, issues } = checkRows(grid, header(), gradeImportDef);
    expect(rows.map((r) => r.value.fullName)).toEqual(['أحمد بن علي', 'سارة بن عمر']);
    expect(issues.map((i) => i.code)).not.toContain('MISSING_NAME');
  });

  it('average and notes columns are not subjects', () => {
    const h = header();
    expect(extractSubjectColumns(grid[1]!, h.columnIndex).map((c) => c.header)).toEqual(['الرياضيات']);
  });

  it('a row without a date says INVALID_DATE, not a raw validation message', () => {
    const { issues } = checkRows(grid, header(), gradeImportDef);
    expect(issues).toContainEqual(expect.objectContaining({ row: 6, column: 'birthDate', code: 'INVALID_DATE' }));
    expect(issues.every((i) => /^[A-Z_]+$/.test(i.code))).toBe(true);
  });

  it('a mark that is not a number is INVALID_MARK, not an empty mark', () => {
    expect(parseGradeMark('abc').error).toBe('INVALID_MARK');
    expect(parseGradeMark('1O').error).toBe('INVALID_MARK');
    expect(parseGradeMark('').error).toBeUndefined();
  });
});
