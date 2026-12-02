import type { SubjectStats } from '@oriachad/shared';
import { formatAverageAr, formatDeltaAr, formatPercentAr } from '@/lib/dashboard-format';

/** Subjects of each level (ranked within the level), then the school-wide view. */
export function SubjectsTable({ subjects }: { subjects: SubjectStats[] }) {
  const groups = new Map<string, SubjectStats[]>();
  for (const s of subjects) {
    const key = s.levelCode ?? 'المؤسسة';
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  return (
    <div className="space-y-4">
      {[...groups].map(([group, rows]) => (
        <table key={group} className="w-full text-xs text-start">
          <caption className="text-start text-sm font-semibold text-slate-700 py-2">{group}</caption>
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              {['المادة', 'عدد العلامات', 'المعدل', 'نسبة ≥ 10', 'الرتبة', 'التطور'].map((h) => (
                <th key={h} scope="col" className="px-2 py-2 text-start font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((s) => (
              <tr key={`${group}-${s.subjectCode}`}>
                <th scope="row" className="px-2 py-1.5 text-start font-semibold text-slate-800">
                  {s.nameAr}
                </th>
                <td className="px-2 py-1.5 tabular-nums">{s.count}</td>
                <td className="px-2 py-1.5 tabular-nums">{formatAverageAr(s.mean)}</td>
                <td className="px-2 py-1.5 tabular-nums">{s.passRate === null ? '—' : formatPercentAr(s.passRate)}</td>
                <td className="px-2 py-1.5 tabular-nums">{s.rankInLevel ?? '—'}</td>
                <td className="px-2 py-1.5 tabular-nums">{formatDeltaAr(s.progress)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
    </div>
  );
}
