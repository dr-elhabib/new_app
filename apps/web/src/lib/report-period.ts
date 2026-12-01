import type { OfficialReportKind } from '@oriachad/shared';

export const OFFICIAL_REPORT_TITLES: Record<OfficialReportKind, string> = {
  monthly: 'التقرير الشهري لنشاطات مستشاري التوجيه',
  term: 'التقرير الفصلي لنشاطات مستشاري التوجيه',
  annual: 'التقرير السنوي لنشاطات مستشاري التوجيه',
};

const MONTHS_AR = [
  'جانفي',
  'فيفري',
  'مارس',
  'أفريل',
  'ماي',
  'جوان',
  'جويلية',
  'أوت',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const TERMS_AR: Record<string, string> = {
  T1: 'الفصل الأول',
  T2: 'الفصل الثاني',
  T3: 'الفصل الثالث',
};

/** Human-readable Arabic label for a report period (`2026-11`, `T1`, `2026/2027`). */
export function formatReportPeriodAr(kind: OfficialReportKind, label: string): string {
  if (kind === 'monthly') {
    const match = /^(\d{4})-(\d{2})$/.exec(label);
    const month = match ? MONTHS_AR[Number(match[2]) - 1] : undefined;
    return match && month ? `${month} ${match[1]}` : label;
  }
  if (kind === 'term') return TERMS_AR[label] ?? label;
  return `السنة الدراسية ${label}`;
}

/** `2026/2027` → `2025/2026`; unparseable input is returned unchanged. */
export function previousYearLabel(yearLabel: string): string {
  const match = /^(\d{4})\/(\d{4})$/.exec(yearLabel);
  if (!match) return yearLabel;
  return `${Number(match[1]) - 1}/${Number(match[2]) - 1}`;
}
