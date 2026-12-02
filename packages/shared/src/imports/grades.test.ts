import { describe, expect, it } from 'vitest';
import { checkRows, locateHeader } from './check';
import {
  extractSubjectColumns,
  findTermAverageColumn,
  gradeImportDef,
  parseGradeMark,
  parseTermAverageHeader,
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

describe('official term average (المعدل الفصلي, decision D1)', () => {
  it('reads the term from the usual Ministry average headers', () => {
    expect(parseTermAverageHeader('معدل الفصل 1')).toBe('T1');
    expect(parseTermAverageHeader('معدل ف 2')).toBe('T2');
    expect(parseTermAverageHeader('معدل ت 3')).toBe('T3');
    expect(parseTermAverageHeader('المعدل 2')).toBe('T2');
    expect(parseTermAverageHeader('معدل الفصل1')).toBe('T1');
    expect(parseTermAverageHeader('معدل الفصل الأول')).toBe('T1');
    expect(parseTermAverageHeader('معدل الفصل الثاني')).toBe('T2');
    expect(parseTermAverageHeader('Moy T3')).toBe('T3');
  });

  it('other headers are not term averages', () => {
    for (const h of ['المعدل', 'المعدل العام', 'معدل الفصل', 'المعدل السنوي', 'الرياضيات ف 1', 'الرياضيات']) {
      expect(parseTermAverageHeader(h)).toBeNull();
    }
  });

  it('a multi-term sheet uses only the average of the imported term', () => {
    const headers = ['اللقب والاسم', 'الرياضيات ف 1', 'الرياضيات ف 2', 'معدل الفصل 1', 'معدل الفصل 2'];
    expect(findTermAverageColumn(headers, 'T1')).toBe(3);
    expect(findTermAverageColumn(headers, 'T2')).toBe(4);
    expect(findTermAverageColumn(headers, 'T3')).toBeNull();
  });

  it('a single generic average column belongs to the imported term', () => {
    expect(findTermAverageColumn(['اللقب والاسم', 'الرياضيات', 'المعدل'], 'T2')).toBe(2);
  });

  it('two generic average columns are ambiguous: none is taken', () => {
    expect(findTermAverageColumn(['الرياضيات', 'المعدل', 'المعدل العام'], 'T1')).toBeNull();
  });

  it('a numbered average for another term never falls back to the generic column', () => {
    expect(findTermAverageColumn(['الرياضيات', 'المعدل', 'معدل الفصل 1'], 'T2')).toBeNull();
  });

  it('average headers are never subjects, whatever their spelling', () => {
    const headers = ['اللقب والاسم', 'الرياضيات', 'معدل الفصل1', 'Moy T1', 'المعدل الفصلي'];
    expect(extractSubjectColumns(headers, { fullName: 0 }).map((c) => c.header)).toEqual(['الرياضيات']);
  });

  const sheet: string[][] = [
    ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات ف 2', 'معدل الفصل 1', 'معدل الفصل 2'],
    ['أحمد بن علي', '2008-02-01', '14', '12,25', '13,5'],
    ['سارة بن عمر', '2008-03-02', '11', '10', ''],
    ['ياسين مرابط', '2008-04-03', '9', '8', '24'],
    ['ليلى قاسمي', '2008-05-04', '', '', '15'],
  ];
  const check = () =>
    checkRows(sheet, locateHeader(sheet, gradeImportDef.columns)!, gradeImportDef, {
      term: 'T2',
      classCode: '1AS1',
    });

  it('each row carries the average of the imported term', () => {
    const { rows } = check();
    expect(rows.map((r) => r.value.termAverage?.mark ?? null)).toEqual([13.5, null, 24, 15]);
    expect(rows[2]!.value.termAverage?.error).toBe('MARK_OUT_OF_RANGE');
  });

  it('a row with only the average filled is not an empty row', () => {
    const { rows } = check();
    expect(rows.map((r) => r.value.fullName)).toContain('ليلى قاسمي');
  });

  it('a sheet with no average column leaves termAverage undefined', () => {
    const noAvg: string[][] = [
      ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات'],
      ['أحمد بن علي', '2008-02-01', '14'],
    ];
    const { rows } = checkRows(noAvg, locateHeader(noAvg, gradeImportDef.columns)!, gradeImportDef, {
      term: 'T1',
      classCode: '1AS1',
    });
    expect(rows[0]!.value.termAverage).toBeUndefined();
  });
});
