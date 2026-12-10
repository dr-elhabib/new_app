import type {
  OrganizationReadinessCode,
  OrganizationReadinessItem,
} from '../../schemas/educational-organization';

export const ORGANIZATION_READINESS_AR: Record<OrganizationReadinessCode, string> = {
  NO_ENROLLMENTS: 'لا يوجد تلاميذ مسجلون',
  NO_TERM_GRADES: 'نتائج الفصل غير مستوردة',
  STUDENTS_WITHOUT_AVERAGE: 'تلاميذ دون معدل (يُصنَّفون «غير مصنَّف»)',
  RULES_INCOMPLETE: 'قواعد الانتقال ناقصة',
  FLOWS_NOT_100: 'نسب التدفق لا تساوي 100٪',
  FLOW_TO_CLOSED_ROW: 'نسبة تدفق نحو شعبة مغلقة',
  NO_FEEDERS: 'لا توجد مؤسسات مغذية لمستوى الدخول',
  NO_RULES: 'شروط التشخيص غير محددة',
  PAST_YEAR_HISTORY_ONLY: 'سنة سابقة: تُعرض النتائج المحفوظة فقط',
};

export const ORGANIZATION_READY_AR: Record<OrganizationReadinessCode, string> = {
  NO_ENROLLMENTS: 'التلاميذ مسجلون',
  NO_TERM_GRADES: 'نتائج الفصل مستوردة',
  STUDENTS_WITHOUT_AVERAGE: 'لكل التلاميذ معدل',
  RULES_INCOMPLETE: 'قواعد الانتقال مكتملة',
  FLOWS_NOT_100: 'نسب التدفق مكتملة',
  FLOW_TO_CLOSED_ROW: 'لا توجد تدفقات نحو شعب مغلقة',
  NO_FEEDERS: 'المؤسسات المغذية محددة',
  NO_RULES: 'شروط التشخيص محددة',
  PAST_YEAR_HISTORY_ONLY: 'سنة سابقة: تُعرض النتائج المحفوظة فقط',
};

export function organizationReadiness(c: {
  enrollments: number;
  studentsWithTermGrades: number;
  studentsWithoutAverage: number;
  rowsMissingRules: number;
  sourcesNot100: number;
  flowsToClosedRow: number;
  entryLevelHasFeeders: boolean;
  rules: number;
  readOnly: boolean;
}): OrganizationReadinessItem[] {
  if (c.readOnly) {
    return [{ code: 'PAST_YEAR_HISTORY_ONLY', level: 'OK' }];
  }

  const items: OrganizationReadinessItem[] = [];

  if (c.enrollments === 0) {
    items.push({ code: 'NO_ENROLLMENTS', level: 'BLOCKING', fixHref: '/classes' });
  }
  if (c.studentsWithTermGrades === 0) {
    items.push({ code: 'NO_TERM_GRADES', level: 'BLOCKING', fixHref: '/grades' });
  }
  if (c.rowsMissingRules > 0) {
    items.push({
      code: 'RULES_INCOMPLETE',
      level: 'BLOCKING',
      count: c.rowsMissingRules,
      fixHref: '?settings=rules',
    });
  }
  if (c.sourcesNot100 > 0) {
    items.push({
      code: 'FLOWS_NOT_100',
      level: 'BLOCKING',
      count: c.sourcesNot100,
      fixHref: '?settings=flows',
    });
  }
  if (c.flowsToClosedRow > 0) {
    items.push({
      code: 'FLOW_TO_CLOSED_ROW',
      level: 'BLOCKING',
      count: c.flowsToClosedRow,
      fixHref: '?settings=flows',
    });
  }
  if (c.studentsWithoutAverage > 0) {
    items.push({
      code: 'STUDENTS_WITHOUT_AVERAGE',
      level: 'WARNING',
      count: c.studentsWithoutAverage,
      fixHref: '/grades',
    });
  }
  if (!c.entryLevelHasFeeders) {
    items.push({
      code: 'NO_FEEDERS',
      level: 'WARNING',
      fixHref: '?settings=feeders',
    });
  }
  if (c.rules === 0) {
    items.push({
      code: 'NO_RULES',
      level: 'WARNING',
      fixHref: '/admin/diagnoses',
    });
  }

  return items;
}
