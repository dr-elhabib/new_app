import type { ProgressiveStation } from './types';

export type ProgressiveReadinessLevel = 'BLOCKING' | 'WARNING' | 'OK';

export interface ProgressiveReadinessItem<C extends string = string> {
  code: C;
  level: ProgressiveReadinessLevel;
  messageAr: string;
  count?: number;
  detailAr?: string[];
  fixHref?: string;
}

export type ProgressiveReadinessCode =
  | 'NO_STUDENTS'
  | 'NO_GRADES'
  | 'NO_PROFILES'
  | 'NO_DESIRES'
  | 'NO_RULES'
  | 'ARRIVALS'
  | 'DEPARTURES';

export const PROGRESSIVE_READINESS_AR: Record<ProgressiveReadinessCode, string> = {
  NO_STUDENTS: 'لا يوجد تلاميذ معنيون بالتوجيه',
  NO_GRADES: 'لم تُستورد نقاط الفصل بعد',
  NO_PROFILES: 'لم تُضبط ملامح التوجيه بعد',
  NO_DESIRES: 'لم تُدخل رغبات التلاميذ بعد',
  NO_RULES: 'لا توجد شروط تشخيص مضبوطة للتوجيه التدريجي',
  ARRIVALS: 'تلاميذ بدون نقاط ف1 (وافدون في ف2)',
  DEPARTURES: 'تلاميذ غادروا بعد ف1',
};

export function progressiveReadiness(params: {
  station: ProgressiveStation;
  studentsCount: number;
  hasGrades: boolean;
  hasProfiles: boolean;
  hasDesires: boolean;
  rulesCount: number;
  arrivals: string[];
  departures: string[];
}): ProgressiveReadinessItem<ProgressiveReadinessCode>[] {
  const item = (
    code: ProgressiveReadinessCode,
    problem: boolean,
    level: 'BLOCKING' | 'WARNING',
    extra: Partial<ProgressiveReadinessItem<ProgressiveReadinessCode>> = {},
  ): ProgressiveReadinessItem<ProgressiveReadinessCode> => ({
    code,
    level: problem ? level : 'OK',
    messageAr: PROGRESSIVE_READINESS_AR[code],
    ...(problem ? extra : {}),
  });

  const items: ProgressiveReadinessItem<ProgressiveReadinessCode>[] = [
    item('NO_STUDENTS', params.studentsCount === 0, 'BLOCKING', {
      fixHref: '/data/students',
    }),
    item('NO_GRADES', !params.hasGrades, 'BLOCKING', {
      fixHref: '/data/grades',
    }),
    item('NO_PROFILES', !params.hasProfiles, 'BLOCKING', {
      fixHref: '/admin/orientation-profiles',
    }),
    item('NO_DESIRES', !params.hasDesires, 'WARNING', {
      fixHref: '/orientation/desires',
    }),
    item('NO_RULES', params.rulesCount === 0, 'WARNING', {
      fixHref: '/admin/diagnoses',
    }),
  ];

  if (params.station === 'T1T2') {
    items.push(
      item('ARRIVALS', params.arrivals.length > 0, 'WARNING', {
        count: params.arrivals.length,
        detailAr: params.arrivals,
      }),
      item('DEPARTURES', params.departures.length > 0, 'WARNING', {
        count: params.departures.length,
        detailAr: params.departures,
      }),
    );
  }

  return items;
}
