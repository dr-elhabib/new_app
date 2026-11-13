import { describe, expect, it } from 'vitest';
import {
  extractSubjectColumns,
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
    const headers = ['رقم التعريف', 'اللقب والاسم', 'تاريخ الميلاد', 'الإعادة', 'الرياضيات', 'العلوم الفيزيائية'];
    const columnIndex = {
      matricule: 0,
      fullName: 1,
      birthDate: 2,
      repeating: 3,
    };

    const subs = extractSubjectColumns(headers, columnIndex);
    expect(subs).toEqual([
      { colIndex: 4, header: 'الرياضيات' },
      { colIndex: 5, header: 'العلوم الفيزيائية' },
    ]);
  });
});
