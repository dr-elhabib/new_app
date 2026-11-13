import Link from 'next/link';
import { READINESS_AR, type ReadinessItem } from '@oriachad/shared';

const ICON = { OK: '✓', WARNING: '⚠', BLOCKING: '✗' } as const;

/** Wording when the check passes. */
const OK_AR: Record<ReadinessItem['code'], string> = {
  NO_PREVIOUS_YEAR: 'السنة الدراسية السابقة موجودة',
  NO_CURRENT_ENROLLMENTS: 'التلاميذ مسجلون هذه السنة',
  NO_LAST_YEAR_GRADES: 'النتائج السنوية للسنة الماضية مستوردة',
  NO_RULES: 'شروط التحليل محددة',
  STUDENTS_WITHOUT_LAST_YEAR_DATA: 'لكل التلاميذ نتائج في السنة الماضية',
  NO_PROFESSOR_ASSIGNMENTS_LAST_YEAR: 'إسنادات الأساتذة للسنة الماضية موجودة',
  PAST_YEAR_HISTORY_ONLY: READINESS_AR.PAST_YEAR_HISTORY_ONLY,
};
const TONE = {
  OK: 'text-emerald-700',
  WARNING: 'text-amber-700',
  BLOCKING: 'text-destructive',
} as const;

/** What the analysis needs, each problem linked to the screen that fixes it. */
export function ReadinessBlock({ items }: { items: ReadinessItem[] }) {
  return (
    <section aria-labelledby="readiness-title" className="p-4 border rounded-lg bg-card">
      <h2 id="readiness-title" className="text-sm font-semibold mb-2">جاهزية البيانات</h2>
      <ul className="space-y-1 text-sm">
        {items.map((i) => (
          <li key={i.code} className={`flex items-center gap-2 ${TONE[i.level]}`}>
            <span aria-hidden>{ICON[i.level]}</span>
            <span>
              {i.level === 'OK' ? OK_AR[i.code] : READINESS_AR[i.code]}
              {i.count !== undefined && i.level !== 'OK' && ` (${i.count})`}
            </span>
            {i.fixHref && i.level !== 'OK' && (
              <Link href={i.fixHref} className="underline text-xs">إصلاح</Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
