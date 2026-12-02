import type { SchoolTerm, TermKey } from './types';

/** What the term-analysis page checks before showing results (spec §4.3); each problem links to its fix. */

export type TermReadinessCode =
  | 'NO_ENROLLMENTS'
  | 'NO_TERM_GRADES'
  | 'INCOMPLETE_CLASSES'
  | 'STUDENTS_WITHOUT_AVERAGE'
  | 'TERM_NOT_LOCKED'
  | 'NO_RULES'
  | 'NO_PREVIOUS_TERM'
  | 'ANNUAL_NEEDS_ALL_TERMS'
  | 'AVERAGE_MISMATCH'
  | 'PAST_YEAR_HISTORY_ONLY';

export interface TermReadinessItem {
  code: TermReadinessCode;
  level: 'BLOCKING' | 'WARNING' | 'OK';
  count?: number;
  /** One line per affected item, e.g. `4AM2: الرياضيات، اللغة العربية`. */
  detailAr?: string[];
  fixHref?: string;
}

export interface TermAnalysisCounts {
  term: TermKey;
  enrolled: number;
  /** Students with any mark or stored average for the analysed term (T1–T3). */
  studentsWithTermData: number;
  incompleteClasses: Array<{ classCode: string; missingSubjectsAr: string[] }>;
  studentsWithoutAverage: number;
  termLocked: boolean;
  rules: number;
  studentsWithPreviousTermData: number;
  /** Terms with no data at all (used by the annual view). */
  termsWithoutData: SchoolTerm[];
  mismatches: number;
}

export const TERM_READINESS_AR: Record<TermReadinessCode, string> = {
  NO_ENROLLMENTS: 'لا يوجد تلاميذ مسجلون هذه السنة',
  NO_TERM_GRADES: 'لم تُستورد نتائج هذا الفصل',
  INCOMPLETE_CLASSES: 'أقسام نتائجها غير مكتملة',
  STUDENTS_WITHOUT_AVERAGE: 'تلاميذ بلا معدل: مستبعدون من الحساب ولا يُحسبون صفرًا',
  TERM_NOT_LOCKED: 'الفصل غير مقفل: قد تتغير الأرقام',
  NO_RULES: 'لا توجد شروط تشخيص: تُعرض الإحصائيات دون تشخيصات',
  NO_PREVIOUS_TERM: 'لا توجد نتائج للفصل السابق: المقارنة غير متاحة',
  ANNUAL_NEEDS_ALL_TERMS: 'التحليل السنوي يحتاج نتائج الفصول الثلاثة',
  AVERAGE_MISMATCH: 'معدلات رسمية تختلف عن المعدلات المحسوبة من العلامات',
  PAST_YEAR_HISTORY_ONLY: 'سنة سابقة: تُعرض النتائج المحفوظة فقط',
};

const TERM_AR: Record<SchoolTerm, string> = { T1: 'الفصل الأول', T2: 'الفصل الثاني', T3: 'الفصل الثالث' };

export function termAnalysisReadiness(c: TermAnalysisCounts): TermReadinessItem[] {
  const item = (
    code: TermReadinessCode,
    problem: boolean,
    level: 'BLOCKING' | 'WARNING',
    extra: Partial<TermReadinessItem> = {},
  ): TermReadinessItem => ({ code, level: problem ? level : 'OK', ...(problem ? extra : {}) });
  const annual = c.term === 'ANNUAL';
  const hasPreviousTerm = c.term === 'T2' || c.term === 'T3';
  return [
    item('NO_ENROLLMENTS', c.enrolled === 0, 'BLOCKING', { fixHref: '/data/students' }),
    item('NO_TERM_GRADES', !annual && c.studentsWithTermData === 0, 'BLOCKING', { fixHref: '/data/grades/import' }),
    item('ANNUAL_NEEDS_ALL_TERMS', annual && c.termsWithoutData.length > 0, 'BLOCKING', {
      detailAr: c.termsWithoutData.map((t) => TERM_AR[t]),
      fixHref: '/data/grades/import',
    }),
    item('INCOMPLETE_CLASSES', c.incompleteClasses.length > 0, 'WARNING', {
      count: c.incompleteClasses.length,
      detailAr: c.incompleteClasses.map((k) => `${k.classCode}: ${k.missingSubjectsAr.join('، ')}`),
      fixHref: '/data/grades',
    }),
    item('STUDENTS_WITHOUT_AVERAGE', c.studentsWithoutAverage > 0, 'WARNING', { count: c.studentsWithoutAverage }),
    item('TERM_NOT_LOCKED', !annual && !c.termLocked, 'WARNING', { fixHref: '/data/grades' }),
    item('NO_RULES', c.rules === 0, 'WARNING'),
    item('NO_PREVIOUS_TERM', hasPreviousTerm && c.studentsWithPreviousTermData === 0, 'WARNING', {
      fixHref: '/data/grades/import',
    }),
    item('AVERAGE_MISMATCH', c.mismatches > 0, 'WARNING', { count: c.mismatches }),
  ];
}
