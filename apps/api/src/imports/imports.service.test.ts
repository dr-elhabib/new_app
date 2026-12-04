import { describe, expect, it } from 'vitest';
import { detectFileSchoolType } from './imports.service';

describe('detectFileSchoolType', () => {
  it('detects SECONDARY when grid mentions الهندسة', () => {
    expect(detectFileSchoolType([['الشعبة', 'الهندسة']])).toBe('SECONDARY');
  });

  it('detects SECONDARY when grid mentions تقني رياضي', () => {
    expect(detectFileSchoolType([['الشعبة', 'تقني رياضي']])).toBe('SECONDARY');
  });
});
