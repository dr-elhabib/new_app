import { describe, expect, it } from 'vitest';
import { parseGradeInput } from './grid-averages';

describe('parseGradeInput', () => {
  it('reads a mark, accepting a comma as the decimal point', () => {
    expect(parseGradeInput('12,5')).toEqual({ mark: 12.5, isAbsent: false });
    expect(parseGradeInput('20')).toEqual({ mark: 20, isAbsent: false });
  });

  it('keeps an in-progress decimal like "12." as a valid partial input', () => {
    expect(parseGradeInput('12.')).toEqual({ mark: 12, isAbsent: false });
  });

  it('empty or "--" clears the cell', () => {
    expect(parseGradeInput('')).toEqual({ mark: null, isAbsent: false });
    expect(parseGradeInput(' -- ')).toEqual({ mark: null, isAbsent: false });
  });

  it('"غ" or "abs" is absent when absence is allowed, rejected otherwise', () => {
    expect(parseGradeInput('غ')).toEqual({ mark: null, isAbsent: true });
    expect(parseGradeInput('ABS')).toEqual({ mark: null, isAbsent: true });
    expect(parseGradeInput('غ', { allowAbsent: false })).toBeNull();
  });

  it('rejects out-of-range or malformed input (null = ignore the keystroke)', () => {
    expect(parseGradeInput('21')).toBeNull();
    expect(parseGradeInput('1a')).toBeNull();
    expect(parseGradeInput('12.345')).toBeNull();
  });
});
