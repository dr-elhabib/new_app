import { describe, expect, it } from 'vitest';
import { formatInterviewNumber, isParentInterview, PARENT_INTERVIEW_PREFIX } from './casework';

describe('casework domain', () => {
  it("formatInterviewNumber('2026/2027', 7) === '2026/2027-007'", () => {
    expect(formatInterviewNumber('2026/2027', 7)).toBe('2026/2027-007');
    expect(formatInterviewNumber('2026/2027', 42)).toBe('2026/2027-042');
    expect(formatInterviewNumber('2026/2027', 105)).toBe('2026/2027-105');
  });

  describe('isParentInterview', () => {
    it('returns true when explicit withParent is true', () => {
      expect(isParentInterview({ withParent: true, notes: 'ملاحظات عادية' })).toBe(true);
    });

    it('returns false when explicit withParent is false', () => {
      expect(isParentInterview({ withParent: false, notes: `${PARENT_INTERVIEW_PREFIX} تم اللقاء` })).toBe(false);
    });

    it('returns true when notes starts with structured parent prefix', () => {
      expect(isParentInterview({ notes: `${PARENT_INTERVIEW_PREFIX} مناقشة الوضع الدراسي` })).toBe(true);
      expect(isParentInterview({ notes: 'مقابلة مع ولي الأمر' })).toBe(true);
    });

    it('returns false for general student notes mentioning parent without structured prefix', () => {
      expect(isParentInterview({ notes: 'حضر الطالب وتم الاتصال بـ ولي أمره هاتفيا' })).toBe(false);
      expect(isParentInterview({ notes: 'أمر التلميذ يحتاج متابعة' })).toBe(false);
      expect(isParentInterview({ notes: null })).toBe(false);
    });
  });
});
