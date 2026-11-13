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
