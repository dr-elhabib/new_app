import { formatClassCodeAr, type TermAnalysisResult } from '@oriachad/shared';
import { formatAverageAr, formatDeltaAr } from '@/lib/dashboard-format';

const SOURCE_AR = { IMPORTED: 'رسمي', MANUAL: 'رسمي (مُدخل)', COMPUTED: 'محسوب' } as const;

/** Every student: average and where it comes from, ranks, and progress since the previous term. */
export function StudentsTable({ result }: { result: TermAnalysisResult }) {
  const classCode = new Map(result.classes.map((c) => [c.classId, c.code]));
  const rows = [...result.students].sort((a, b) => (b.average ?? -1) - (a.average ?? -1));
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs text-start">
        <thead className="bg-slate-50 text-slate-600">
          <tr>
            {['التلميذ', 'القسم', 'معدل الفصل', 'المصدر', 'الرتبة في القسم', 'الرتبة في المستوى', 'التطور'].map((h) => (
              <th key={h} scope="col" className="px-2 py-2 text-start font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((s) => (
            <tr key={s.studentId}>
              <th scope="row" className="px-2 py-1.5 text-start font-semibold text-slate-800">
                {s.nameAr}
              </th>
              <td className="px-2 py-1.5">{formatClassCodeAr(classCode.get(s.classId) ?? '')}</td>
              <td className="px-2 py-1.5 tabular-nums">
                {formatAverageAr(s.average)}
                {s.mismatch && (
                  <span className="ms-1 text-amber-700" title={`المحسوب من العلامات: ${formatAverageAr(s.computed)}`}>
                    ⚠<span className="sr-only">{`المحسوب من العلامات: ${formatAverageAr(s.computed)}`}</span>
                  </span>
                )}
              </td>
              <td className="px-2 py-1.5">{s.source ? SOURCE_AR[s.source] : 'ناقص'}</td>
              <td className="px-2 py-1.5 tabular-nums">{s.ranks.class ?? '—'}</td>
              <td className="px-2 py-1.5 tabular-nums">{s.ranks.level ?? '—'}</td>
              <td className="px-2 py-1.5 tabular-nums">{formatDeltaAr(s.progress)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
