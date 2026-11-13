import { todayInAlgiers } from '../time';
import { addSchoolDays, isHoliday } from './calendar';
import type { TaskStatus } from './enums';

type Holidays = ReadonlyArray<{ startsOn: string; endsOn: string }>;

function isWeekend(iso: string): boolean {
  const [y, m, d] = iso.split('-').map(Number);
  const dow = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();
  return dow === 5 || dow === 6;
}

/** The first school day (Sun–Thu, not a holiday) on or after `date`. */
function firstSchoolDayFrom(date: string, holidays: Holidays): string {
  return isWeekend(date) || isHoliday(date, [...holidays])
    ? addSchoolDays(date, 1, [...holidays])
    : date;
}

/**
 * Default dates for a program item built from a card with no dates of its own:
 * start `offsetDays` school days after the year's first school day, and last
 * `durationDays` school days (the start counts as day 1).
 */
export function defaultItemDates(
  yearStartsOn: string,
  offsetDays: number,
  durationDays: number,
  holidays: Holidays,
): { plannedStart: string; plannedEnd: string } {
  const first = firstSchoolDayFrom(yearStartsOn, holidays);
  const plannedStart = addSchoolDays(first, Math.max(0, offsetDays), [...holidays]);
  const plannedEnd = addSchoolDays(plannedStart, Math.max(1, durationDays) - 1, [...holidays]);
  return { plannedStart, plannedEnd };
}

const OPEN_STATUSES: ReadonlySet<TaskStatus> = new Set(['PLANNED', 'IN_PROGRESS', 'PAUSED']);

/** Past its planned end (by Algeria's date) and still open. */
export function isOverdue(
  item: { plannedEnd: string; status: TaskStatus },
  now: Date = new Date(),
): boolean {
  return OPEN_STATUSES.has(item.status) && item.plannedEnd < todayInAlgiers(now);
}
