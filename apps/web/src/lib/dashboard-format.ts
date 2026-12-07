const DAY = new Intl.DateTimeFormat('ar-DZ', { dateStyle: 'full' });
const MEDIUM = new Intl.DateTimeFormat('ar-DZ', { dateStyle: 'medium' });
const PERCENT = new Intl.NumberFormat('ar-DZ', { maximumFractionDigits: 0 });

function parseDay(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00`);
}

export function formatDayAr(isoDate: string): string {
  return DAY.format(parseDay(isoDate));
}

export function formatDateRangeAr(startIso: string, endIso: string): string {
  if (startIso === endIso) return formatDayAr(startIso);
  return MEDIUM.formatRange(parseDay(startIso), parseDay(endIso));
}

export function formatPercentAr(value: number): string {
  return `${PERCENT.format(value)}%`;
}

/** A change in points with its sign (`+1.25`, `-0.50`), or `—` when there is no previous value. */
export function formatDeltaAr(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  return `${value > 0 ? '+' : ''}${value.toFixed(2)}`;
}

/** An average or a mark /20 with two decimals (`12.50`), or `—` when there is none. */
export function formatAverageAr(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : value.toFixed(2);
}

/** Whole calendar days between two YYYY-MM-DD dates (positive when toIso > fromIso). */
export function diffDays(fromIso: string, toIso: string): number {
  const from = parseDay(fromIso).getTime();
  const to = parseDay(toIso).getTime();
  return Math.max(0, Math.round((to - from) / 86_400_000));
}

/** Format an ISO datetime's local time in Arabic (e.g. `09:30 ص`), or null if invalid/midnight-only date. */
export function formatTimeAr(isoDatetime: string | null | undefined): string | null {
  if (!isoDatetime || !isoDatetime.includes('T')) return null;
  const d = new Date(isoDatetime);
  if (Number.isNaN(d.getTime())) return null;
  const hours = d.getHours();
  const minutes = d.getMinutes();
  const period = hours >= 12 ? 'م' : 'ص';
  const h12 = hours % 12 || 12;
  const hh = String(h12).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  return `${hh}:${mm} ${period}`;
}

/** «4 ديس 2026 10:30 م» for an ISO timestamp (medium date in local time, then the time). */
export function formatDateTimeAr(isoDatetime: string): string {
  const d = new Date(isoDatetime);
  if (Number.isNaN(d.getTime())) return isoDatetime;
  return `${MEDIUM.format(d)} ${formatTimeAr(isoDatetime) ?? ''}`.trim();
}

/** Semantic text color class for a signed numeric delta (positive = emerald, negative = rose). */
export function deltaToneClass(value: number | null | undefined): string {
  if (value === null || value === undefined || value === 0) return 'text-slate-500';
  return value > 0 ? 'text-emerald-700 font-semibold' : 'text-rose-600 font-semibold';
}

/** Extract YYYY-MM-DD from an ISO timestamp or date string. */
export function formatIsoDate(isoDatetime: string): string {
  return isoDatetime.slice(0, 10);
}
