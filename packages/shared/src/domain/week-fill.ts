import { isHoliday, type Period, type SchoolDay, type SchoolSlot } from './calendar';

export interface WeekFillItem {
  id: number;
  titleAr: string;
  /** Classes the activity targets; each gets one slot inside its own break times. */
  classIds: number[];
}

export interface WeekFillInput {
  week: number;
  /** The week's five dates, Sunday..Thursday. */
  dates: string[];
  holidays: ReadonlyArray<{ startsOn: string; endsOn: string }>;
  /** Items overlapping the week, already in plannedStart order. */
  items: WeekFillItem[];
  breaks: Map<number, SchoolSlot[]>;
  /** Slots already used this week (manual or earlier fills); never overwritten. */
  taken: SchoolSlot[];
  /** Optional adviser/professor unavailable slots to skip. */
  blockedSlots?: SchoolSlot[];
}

export interface PlacedSlot {
  day: SchoolDay;
  period: Period;
  programItemId: number;
  classId: number | null;
}

const DAYS: SchoolDay[] = [0, 1, 2, 3, 4];
const PERIODS: Period[] = [1, 2, 3, 4, 5, 6, 7, 8];

const key = (s: SchoolSlot) => `${s.day}:${s.period}`;

/**
 * Places the week's items in free slots, Sunday→Thursday and period 1→8.
 * An item with classes gets one slot per class, inside that class's breaks;
 * an item without classes takes the first free slot. Items with any class (or
 * no slot at all) left unplaced are returned in `unplaced`.
 */
export function autoFill(input: WeekFillInput): { placed: PlacedSlot[]; unplaced: number[] } {
  const used = new Set([...input.taken, ...(input.blockedSlots ?? [])].map(key));
  const holidayDays = new Set(
    DAYS.filter((d) => input.dates[d] && isHoliday(input.dates[d]!, [...input.holidays])),
  );
  const free = (s: SchoolSlot) => !used.has(key(s)) && !holidayDays.has(s.day);

  const placed: PlacedSlot[] = [];
  const unplaced: number[] = [];

  for (const item of input.items) {
    let missed = false;
    if (item.classIds.length === 0) {
      const slot = DAYS.flatMap((day) => PERIODS.map((period) => ({ day, period }))).find(free);
      if (slot) {
        used.add(key(slot));
        placed.push({ ...slot, programItemId: item.id, classId: null });
      } else {
        missed = true;
      }
    } else {
      for (const classId of item.classIds) {
        const breaks = [...(input.breaks.get(classId) ?? [])].sort(
          (a, b) => a.day - b.day || a.period - b.period,
        );
        const slot = breaks.find(free);
        if (slot) {
          used.add(key(slot));
          placed.push({ day: slot.day, period: slot.period, programItemId: item.id, classId });
        } else {
          missed = true;
        }
      }
    }
    if (missed) unplaced.push(item.id);
  }
  return { placed, unplaced };
}
