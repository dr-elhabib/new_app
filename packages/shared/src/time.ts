/** Algeria's clock. Server UTC is never used to decide "today". */
export const ALGERIA_TIME_ZONE = 'Africa/Algiers';

const ymd = new Intl.DateTimeFormat('en-CA', {
  timeZone: ALGERIA_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Today's date in Algeria as YYYY-MM-DD. */
export function todayInAlgiers(now: Date = new Date()): string {
  return ymd.format(now);
}

/**
 * The current school year: the published year with the latest start date on or
 * before today. Until the admin publishes a new year, last year stays current.
 */
export function resolveCurrentYear(
  years: ReadonlyArray<{ id: number; startsOn: string; published: boolean }>,
  today: string,
): number | null {
  let best: { id: number; startsOn: string } | null = null;
  for (const y of years) {
    if (!y.published || y.startsOn > today) continue;
    if (!best || y.startsOn > best.startsOn) best = y;
  }
  return best?.id ?? null;
}
