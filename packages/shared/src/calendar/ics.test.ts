import { describe, expect, it } from 'vitest';
import { toIcs } from './ics';

const EVENT = {
  uid: 'slot-1@oriachad',
  date: '2026-01-11',
  start: '08:00',
  end: '09:00',
  summary: 'حصة إعلامية',
};

/** RFC 5545 unfolding: a CRLF followed by one space joins the lines. */
const unfold = (ics: string) => ics.replace(/\r\n /g, '');

describe('toIcs', () => {
  it('emits VEVENT with TZID=Africa/Algiers', () => {
    const ics = toIcs([EVENT]);
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('BEGIN:VTIMEZONE\r\nTZID:Africa/Algiers\r\n');
    expect(ics).toContain('DTSTART;TZID=Africa/Algiers:20260111T080000\r\n');
    expect(ics).toContain('DTEND;TZID=Africa/Algiers:20260111T090000\r\n');
    expect(ics).toContain('UID:slot-1@oriachad\r\n');
    expect(ics.trimEnd().endsWith('END:VCALENDAR')).toBe(true);
    expect(ics.split('\r\n').every((l) => !l.includes('\n'))).toBe(true);
  });

  it('folds a long Arabic summary without breaking UTF-8', () => {
    const summary = 'حصة إعلامية حول الشعب والتخصصات لتلاميذ السنة الرابعة متوسط '.repeat(4);
    const ics = toIcs([{ ...EVENT, summary }]);
    for (const line of ics.split('\r\n')) {
      expect(Buffer.byteLength(line, 'utf8')).toBeLessThanOrEqual(75);
      expect(line).not.toContain('�');
    }
    expect(unfold(ics)).toContain(`SUMMARY:${summary}\r\n`);
  });

  it('escapes commas and semicolons', () => {
    const ics = unfold(toIcs([{ ...EVENT, summary: 'أ, ب; ج', description: 'سطر\nثان' }]));
    expect(ics).toContain('SUMMARY:أ\\, ب\\; ج\r\n');
    expect(ics).toContain('DESCRIPTION:سطر\\nثان\r\n');
  });
});
