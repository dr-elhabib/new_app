import { z } from 'zod';

export type SchoolDay = 0 | 1 | 2 | 3 | 4; // Sunday..Thursday
export type Period = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface SchoolSlot {
  day: SchoolDay;
  period: Period;
}

export const schoolSlotSchema = z.object({
  day: z.union([
    z.literal(0),
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(4),
  ]),
  period: z.union([
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(4),
    z.literal(5),
    z.literal(6),
    z.literal(7),
    z.literal(8),
  ]),
});

export const PERIOD_TIMES: Record<Period, { start: string; end: string }> = {
  1: { start: '08:00', end: '09:00' },
  2: { start: '09:00', end: '10:00' },
  3: { start: '10:00', end: '11:00' },
  4: { start: '11:00', end: '12:00' },
  5: { start: '13:00', end: '14:00' },
  6: { start: '14:00', end: '15:00' },
  7: { start: '15:00', end: '16:00' },
  8: { start: '16:00', end: '17:00' },
};

function parseUtcDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!));
}

function formatUtcIso(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function sundayOf(d: Date): Date {
  const dayOfWeek = d.getUTCDay(); // 0 is Sunday
  return new Date(d.getTime() - dayOfWeek * 86400000);
}

/**
 * Calculate the 1-based school week number. Week 1 is the Sunday-starting week
 * containing yearStartsOn.
 */
export function schoolWeekOf(date: string, yearStartsOn: string): number {
  const targetDate = parseUtcDate(date);
  const startDate = parseUtcDate(yearStartsOn);

  const targetSunday = sundayOf(targetDate);
  const startSunday = sundayOf(startDate);

  const diffDays = Math.round((targetSunday.getTime() - startSunday.getTime()) / 86400000);
  const diffWeeks = Math.floor(diffDays / 7);
  return diffWeeks + 1;
}

/**
 * Returns the 5 school days (Sunday..Thursday) for a given week number.
 */
export function weekDates(week: number, yearStartsOn: string): string[] {
  const startDate = parseUtcDate(yearStartsOn);
  const startSunday = sundayOf(startDate);

  const weekSunday = new Date(startSunday.getTime() + (week - 1) * 7 * 86400000);
  const dates: string[] = [];

  for (let i = 0; i < 5; i++) {
    const d = new Date(weekSunday.getTime() + i * 86400000);
    dates.push(formatUtcIso(d));
  }

  return dates;
}

/**
 * Checks if a given date string falls within any holiday range.
 */
export function isHoliday(
  date: string,
  holidays: Array<{ startsOn: string; endsOn: string }>,
): boolean {
  for (const h of holidays) {
    if (date >= h.startsOn && date <= h.endsOn) {
      return true;
    }
  }
  return false;
}

/**
 * Adds n school days to date, skipping weekends (Friday & Saturday) and holidays.
 */
export function addSchoolDays(
  date: string,
  n: number,
  holidays: Array<{ startsOn: string; endsOn: string }>,
): string {
  let current = parseUtcDate(date);
  let remaining = n;

  while (remaining > 0) {
    current = new Date(current.getTime() + 86400000);
    const dayOfWeek = current.getUTCDay();

    // Skip Friday (5) and Saturday (6)
    if (dayOfWeek === 5 || dayOfWeek === 6) {
      continue;
    }

    const iso = formatUtcIso(current);
    if (isHoliday(iso, holidays)) {
      continue;
    }

    remaining--;
  }

  return formatUtcIso(current);
}

/** Age reference date: 31 December of the school year's first calendar year. */
export function ageReferenceDateForSchoolYear(startYear: number): string {
  return `${startYear}-12-31`;
}

/** Pure age calculation in completed years at `referenceDate` (`YYYY-MM-DD`). */
export function computeAgeAtReferenceDate(birthDate: string, referenceDate: string): number {
  const [bY, bM, bD] = birthDate.split('-').map((p) => parseInt(p, 10));
  const [rY, rM, rD] = referenceDate.split('-').map((p) => parseInt(p, 10));
  if (!bY || !bM || !bD || !rY || !rM || !rD) return 0;
  let age = rY - bY;
  if (rM < bM || (rM === bM && rD < bD)) age -= 1;
  return Math.max(0, age);
}
