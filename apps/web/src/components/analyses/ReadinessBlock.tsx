import { READINESS_AR, type ReadinessItem } from '@oriachad/shared';
import { ReadinessList } from './ReadinessList';

/** Wording when the check passes. */
const OK_AR: Record<ReadinessItem['code'], string> = {
  NO_PREVIOUS_YEAR: 'السنة الدراسية السابقة موجودة',
  NO_CURRENT_ENROLLMENTS: 'التلاميذ مسجلون هذه السنة',
  NO_LAST_YEAR_GRADES: 'نتائج السنة الماضية مستوردة',
  NO_RULES: 'شروط التحليل محددة',
  STUDENTS_WITHOUT_LAST_YEAR_DATA: 'لكل التلاميذ نتائج في السنة الماضية',
  NO_PROFESSOR_ASSIGNMENTS_LAST_YEAR: 'إسنادات الأساتذة للسنة الماضية موجودة',
  PAST_YEAR_HISTORY_ONLY: READINESS_AR.PAST_YEAR_HISTORY_ONLY,
};
/** Past-schooling readiness: the shared readiness list with its own wording. */
export function ReadinessBlock({ items }: { items: ReadinessItem[] }) {
  return <ReadinessList items={items} problemAr={READINESS_AR} okAr={OK_AR} />;
}
