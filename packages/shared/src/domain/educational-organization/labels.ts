import type { OrganizationStation, PromotionStatus, ValueSource } from './types';

export const PROMOTION_STATUS_AR: Record<PromotionStatus, string> = {
  PASS: 'نجاح متوقع',
  REPEAT: 'إعادة متوقعة',
  LEAVE: 'مغادرة متوقعة',
  UNKNOWN: 'غير مصنَّف',
};

export const STATION_AR: Record<OrganizationStation, string> = {
  T1: 'الفصل الأول',
  T1T2: 'الفصلان الأول والثاني',
};

export const STATION_SHORT_AR: Record<OrganizationStation, string> = {
  T1: 'ف1',
  T1T2: 'ف2',
};

export const VALUE_SOURCE_AR: Record<ValueSource, string> = {
  MANUAL: 'يدوي',
  DEFAULT_CLASSES: 'من الأقسام',
  DEFAULT_ENROLLMENTS: 'من التسجيلات',
  DEFAULT_LAST_YEAR_FLOW: 'تدفق السنة الماضية',
  DEFAULT_GENERAL: 'افتراضي عام',
  NONE: 'غير محدد',
};

export function newGroupsPhraseAr(count: number): string {
  if (count === 1) return 'فوج جديد واحد';
  if (count === 2) return 'فوجان جديدان';
  return `${count} أفواج جديدة`;
}
