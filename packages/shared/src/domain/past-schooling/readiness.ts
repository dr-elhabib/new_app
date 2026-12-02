/** What the past-schooling page checks before showing results (each problem links to its fix). */

export type ReadinessCode =
  | 'NO_PREVIOUS_YEAR'
  | 'NO_CURRENT_ENROLLMENTS'
  | 'NO_LAST_YEAR_GRADES'
  | 'NO_RULES'
  | 'STUDENTS_WITHOUT_LAST_YEAR_DATA'
  | 'NO_PROFESSOR_ASSIGNMENTS_LAST_YEAR'
  | 'PAST_YEAR_HISTORY_ONLY';

export interface ReadinessItem {
  code: ReadinessCode;
  level: 'BLOCKING' | 'WARNING' | 'OK';
  count?: number;
  fixHref?: string;
}

export interface PastSchoolingCounts {
  hasPreviousYear: boolean;
  currentStudents: number;
  lastYearGrades: number;
  studentsWithoutData: number;
  professorAssignments: number;
  rules: number;
}

export const READINESS_AR: Record<ReadinessCode, string> = {
  NO_PREVIOUS_YEAR: 'لا توجد سنة دراسية سابقة',
  NO_CURRENT_ENROLLMENTS: 'لا يوجد تلاميذ مسجلون هذه السنة',
  NO_LAST_YEAR_GRADES: 'لم تُستورد نتائج السنة الماضية',
  NO_RULES: 'لم يحدد المشرف شروط هذا التحليل بعد',
  STUDENTS_WITHOUT_LAST_YEAR_DATA: 'تلاميذ بلا نتائج في السنة الماضية (جدد أو منقولون)',
  NO_PROFESSOR_ASSIGNMENTS_LAST_YEAR: 'لا توجد إسنادات الأساتذة للسنة الماضية: قسم الأساتذة غير متاح',
  PAST_YEAR_HISTORY_ONLY: 'سنة سابقة: تُعرض النتائج المحفوظة فقط',
};

export function pastSchoolingReadiness(c: PastSchoolingCounts): ReadinessItem[] {
  const item = (
    code: ReadinessCode,
    problem: boolean,
    level: 'BLOCKING' | 'WARNING',
    extra: Partial<ReadinessItem> = {},
  ): ReadinessItem => ({ code, level: problem ? level : 'OK', ...(problem ? extra : {}) });
  return [
    item('NO_PREVIOUS_YEAR', !c.hasPreviousYear, 'BLOCKING'),
    item('NO_CURRENT_ENROLLMENTS', c.currentStudents === 0, 'BLOCKING', { fixHref: '/students' }),
    item('NO_LAST_YEAR_GRADES', c.lastYearGrades === 0, 'BLOCKING', {
      fixHref: '/grades/import?year=previous',
    }),
    item('NO_RULES', c.rules === 0, 'BLOCKING'),
    item('STUDENTS_WITHOUT_LAST_YEAR_DATA', c.studentsWithoutData > 0, 'WARNING', {
      count: c.studentsWithoutData,
    }),
    item('NO_PROFESSOR_ASSIGNMENTS_LAST_YEAR', c.professorAssignments === 0, 'WARNING', {
      fixHref: '/professors',
    }),
  ];
}

export function readinessBlocks(items: ReadonlyArray<{ level: ReadinessItem['level'] }>): boolean {
  return items.some((i) => i.level === 'BLOCKING');
}
