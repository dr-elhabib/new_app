export type PreOrientationReadinessCode =
  | 'NO_ENROLLMENTS'
  | 'MISSING_PROFILES'
  | 'MISSING_SETTINGS'
  | 'NO_STATION_GRADES'
  | 'INCOMPLETE_CLASSES'
  | 'MISSING_WISHES'
  | 'INCOMPLETE_STUDENTS'
  | 'ZERO_SEAT_STREAMS'
  | 'UNOFFERED_WISHES'
  | 'NO_RULES';

export interface ReadinessItem<C extends string = string> {
  code: C;
  level: 'BLOCKING' | 'WARNING' | 'OK';
  count?: number;
  messageAr: string;
  detailAr?: string[];
  fixHref?: string;
}

export type PreOrientationReadinessItem = ReadinessItem<PreOrientationReadinessCode>;

export interface PreOrientationReadinessInput {
  totalStudents: number;
  studentsWithWishes: number;
  studentsWithoutWishesNames: string[];
  studentsWithStationGrades: number;
  incompleteClasses: Array<{ classCode: string; missingSubjectsAr: string[] }>;
  incompleteStudentsCount: number;
  missingProfilesCount: number;
  missingProfileNames?: string[];
  missingSettingsCount: number;
  zeroSeatStreams: string[];
  unofferedWishStreams: string[];
  rulesCount: number;
}

export const PRE_ORIENTATION_READINESS_AR: Record<PreOrientationReadinessCode, string> = {
  NO_ENROLLMENTS: 'لا يوجد تلاميذ مسجلون في مستويات التوجيه',
  MISSING_PROFILES: 'شعب دون ملمح مضبوط (المواد والمعاملات)',
  MISSING_SETTINGS: 'إعدادات القبول والمقاعد غير مكتملة',
  NO_STATION_GRADES: 'لم تُستورد علامات هذه المحطة بعد',
  INCOMPLETE_CLASSES: 'أقسام علاماتها غير مكتملة',
  MISSING_WISHES: 'تلاميذ دون رغبات مسجلة',
  INCOMPLETE_STUDENTS: 'تلاميذ ببيانات ناقصة (معدل أو مادة ملمح)',
  ZERO_SEAT_STREAMS: 'شعب بـ 0 مقعد متاح',
  UNOFFERED_WISHES: 'رغبات مسجلة نحو شعب بـ 0 مقعد',
  NO_RULES: 'لا توجد شروط تشخيص: ستُعرض النتائج دون تشخيصات',
};

export function computePreOrientationReadiness(
  input: PreOrientationReadinessInput,
): PreOrientationReadinessItem[] {
  const item = (
    code: PreOrientationReadinessCode,
    problem: boolean,
    level: 'BLOCKING' | 'WARNING',
    extra: Partial<PreOrientationReadinessItem> = {},
  ): PreOrientationReadinessItem => ({
    code,
    level: problem ? level : 'OK',
    messageAr: PRE_ORIENTATION_READINESS_AR[code],
    ...(problem ? extra : {}),
  });

  const missingWishesCount = Math.max(0, input.totalStudents - input.studentsWithWishes);

  return [
    item('NO_ENROLLMENTS', input.totalStudents === 0, 'BLOCKING', { fixHref: '/data/students' }),
    item('MISSING_PROFILES', input.missingProfilesCount > 0, 'BLOCKING', {
      count: input.missingProfilesCount,
      detailAr: input.missingProfileNames,
      fixHref: '/admin/orientation-profiles',
    }),
    item('MISSING_SETTINGS', input.missingSettingsCount > 0, 'BLOCKING', {
      count: input.missingSettingsCount,
    }),
    item('NO_STATION_GRADES', input.studentsWithStationGrades === 0, 'BLOCKING', {
      fixHref: '/data/grades/import',
    }),
    item('INCOMPLETE_CLASSES', input.incompleteClasses.length > 0, 'WARNING', {
      count: input.incompleteClasses.length,
      detailAr: input.incompleteClasses.map((c) => `${c.classCode}: ${c.missingSubjectsAr.join('، ')}`),
      fixHref: '/data/grades',
    }),
    item('MISSING_WISHES', missingWishesCount > 0, 'WARNING', {
      count: missingWishesCount,
      messageAr: `الرغبات المسجلة: ${input.studentsWithWishes}/${input.totalStudents}`,
      detailAr: input.studentsWithoutWishesNames,
      fixHref: '/orientation/desires',
    }),
    item('INCOMPLETE_STUDENTS', input.incompleteStudentsCount > 0, 'WARNING', {
      count: input.incompleteStudentsCount,
    }),
    item('ZERO_SEAT_STREAMS', input.zeroSeatStreams.length > 0, 'WARNING', {
      count: input.zeroSeatStreams.length,
      detailAr: input.zeroSeatStreams,
    }),
    item('UNOFFERED_WISHES', input.unofferedWishStreams.length > 0, 'WARNING', {
      count: input.unofferedWishStreams.length,
      detailAr: input.unofferedWishStreams,
    }),
    item('NO_RULES', input.rulesCount === 0, 'WARNING'),
  ];
}
