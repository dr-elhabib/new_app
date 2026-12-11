import {
  availabilitySlotsSchema,
  minutesToTime,
  ReviewTaskType,
  timeToMinutes,
} from '../../schemas/review-cards';
import type { ScheduledSlot, ScheduleInput } from './types';

function parseIsoDayMs(iso: string): number {
  const parts = iso.split('-').map(Number);
  const y = parts[0] ?? 0;
  const m = parts[1] ?? 1;
  const d = parts[2] ?? 1;
  return Date.UTC(y, m - 1, d);
}

const MS_PER_DAY = 86_400_000;

export function countEffectiveStudyDays(
  startDate: string,
  endDate: string,
  holidays: ReadonlyArray<{ startsOn: string; endsOn: string }>,
): { totalDays: number; holidayDays: number; effectiveDays: number } {
  const startMs = parseIsoDayMs(startDate);
  const endMs = parseIsoDayMs(endDate);
  if (endMs < startMs) {
    return { totalDays: 0, holidayDays: 0, effectiveDays: 0 };
  }

  const totalDays = Math.floor((endMs - startMs) / MS_PER_DAY) + 1;
  const holidayDaySet = new Set<number>();

  for (const h of holidays) {
    const hStart = Math.max(startMs, parseIsoDayMs(h.startsOn));
    const hEnd = Math.min(endMs, parseIsoDayMs(h.endsOn));
    for (let cur = hStart; cur <= hEnd; cur += MS_PER_DAY) {
      holidayDaySet.add(cur);
    }
  }

  const holidayDays = holidayDaySet.size;
  return {
    totalDays,
    holidayDays,
    effectiveDays: Math.max(0, totalDays - holidayDays),
  };
}

interface WindowCursor {
  dayOfWeek: number;
  cursorMin: number;
  endMin: number;
  remaining: number;
}

export function scheduleWeeklySlots(input: ScheduleInput): ScheduledSlot[] {
  const parsedSlots = availabilitySlotsSchema.safeParse(input.availabilitySlots);
  if (!parsedSlots.success) {
    throw new Error(parsedSlots.error.issues[0]?.message ?? 'Invalid availability slots');
  }

  const windows: WindowCursor[] = [...parsedSlots.data]
    .sort((a, b) => {
      if (a.dayOfWeek !== b.dayOfWeek) return a.dayOfWeek - b.dayOfWeek;
      return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
    })
    .map((w) => {
      const start = timeToMinutes(w.startTime);
      const end = timeToMinutes(w.endTime);
      return {
        dayOfWeek: w.dayOfWeek,
        cursorMin: start,
        endMin: end,
        remaining: end - start,
      };
    });

  // Build session chunks per subject, sorted by priority (coefficient * weakness) desc
  const orderedSubjects = [...input.allocations]
    .filter((a) => a.allocatedMinutes > 0)
    .sort((a, b) => b.coefficient * b.weaknessScore - a.coefficient * a.weaknessScore);

  const sessions: Array<{
    subjectCode: string;
    durationMinutes: number;
    priority: number;
    sessionIndex: number;
  }> = [];

  for (const subj of orderedSubjects) {
    const unit = Math.max(15, input.unitMinutesBySubject[subj.subjectCode] ?? 60);
    let rem = subj.allocatedMinutes;
    let idx = 0;
    while (rem > 0) {
      const chunk = rem >= unit ? unit : rem;
      // If a tiny remainder < 15m is left and we already have a chunk, merge it into the first chunk
      if (chunk < 15 && idx > 0) {
        const firstForSubj = sessions.find((s) => s.subjectCode === subj.subjectCode);
        if (firstForSubj) {
          firstForSubj.durationMinutes += chunk;
          break;
        }
      }
      sessions.push({
        subjectCode: subj.subjectCode,
        durationMinutes: chunk,
        priority: subj.coefficient * subj.weaknessScore,
        sessionIndex: idx,
      });
      rem -= chunk;
      idx++;
    }
  }

  // Track how many sessions each subject already has on each dayOfWeek
  const subjectCountByDay = new Map<string, Map<number, number>>();
  const getDayCount = (subjectCode: string, day: number): number =>
    subjectCountByDay.get(subjectCode)?.get(day) ?? 0;
  const incDayCount = (subjectCode: string, day: number): void => {
    let map = subjectCountByDay.get(subjectCode);
    if (!map) {
      map = new Map<number, number>();
      subjectCountByDay.set(subjectCode, map);
    }
    map.set(day, (map.get(day) ?? 0) + 1);
  };

  const placed: ScheduledSlot[] = [];

  for (const sess of sessions) {
    let remainingDuration = sess.durationMinutes;

    // Try to fit in a single contiguous window preferring days without this subject
    const exactCandidates = windows
      .filter((w) => w.remaining >= remainingDuration)
      .sort((a, b) => {
        const countA = getDayCount(sess.subjectCode, a.dayOfWeek);
        const countB = getDayCount(sess.subjectCode, b.dayOfWeek);
        if (countA !== countB) return countA - countB;
        if (a.dayOfWeek !== b.dayOfWeek) return a.dayOfWeek - b.dayOfWeek;
        return a.cursorMin - b.cursorMin;
      });

    const taskType: ScheduledSlot['taskType'] =
      sess.durationMinutes <= 45
        ? ReviewTaskType.SUMMARY
        : sess.sessionIndex === 0
          ? ReviewTaskType.REVISION
          : ReviewTaskType.EXERCISES;

    const win = exactCandidates[0];
    if (win) {
      const start = win.cursorMin;
      const end = start + remainingDuration;
      win.cursorMin = end;
      win.remaining -= remainingDuration;
      incDayCount(sess.subjectCode, win.dayOfWeek);
      placed.push({
        dayOfWeek: win.dayOfWeek,
        startTime: minutesToTime(start),
        endTime: minutesToTime(end),
        subjectCode: sess.subjectCode,
        durationMinutes: remainingDuration,
        taskType,
      });
      continue;
    }

    // Fallback: split across available windows if no single window is large enough
    const anyWindows = windows
      .filter((w) => w.remaining > 0)
      .sort((a, b) => {
        const countA = getDayCount(sess.subjectCode, a.dayOfWeek);
        const countB = getDayCount(sess.subjectCode, b.dayOfWeek);
        if (countA !== countB) return countA - countB;
        return b.remaining - a.remaining;
      });

    for (const win of anyWindows) {
      if (remainingDuration <= 0) break;
      const take = Math.min(win.remaining, remainingDuration);
      if (take <= 0) continue;
      const start = win.cursorMin;
      const end = start + take;
      win.cursorMin = end;
      win.remaining -= take;
      remainingDuration -= take;
      incDayCount(sess.subjectCode, win.dayOfWeek);
      placed.push({
        dayOfWeek: win.dayOfWeek,
        startTime: minutesToTime(start),
        endTime: minutesToTime(end),
        subjectCode: sess.subjectCode,
        durationMinutes: take,
        taskType,
      });
    }
  }

  return placed.sort((a, b) => {
    if (a.dayOfWeek !== b.dayOfWeek) return a.dayOfWeek - b.dayOfWeek;
    return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
  });
}
