import type { SubjectStats } from '@oriachad/shared';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { formatAverageAr, formatDeltaAr, formatPercentAr } from '@/lib/dashboard-format';

const COLUMNS: DataTableColumn<SubjectStats>[] = [
  { key: 'subject', header: 'المادة', render: (s) => <span className="font-semibold text-slate-800">{s.nameAr}</span> },
  { key: 'count', header: 'عدد العلامات', render: (s) => s.count },
  { key: 'mean', header: 'المعدل', render: (s) => formatAverageAr(s.mean) },
  { key: 'pass', header: 'نسبة ≥ 10', render: (s) => (s.passRate === null ? '—' : formatPercentAr(s.passRate)) },
  { key: 'rank', header: 'الرتبة', render: (s) => s.rankInLevel ?? '—' },
  { key: 'progress', header: 'التطور', render: (s) => formatDeltaAr(s.progress) },
];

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
        <section key={group} className="space-y-1.5">
          <h3 className="text-sm font-semibold text-slate-700">{group}</h3>
          <DataTable caption={group} columns={COLUMNS} rows={rows} rowKey={(s) => `${group}-${s.subjectCode}`} />
        </section>
      ))}
    </div>
  );
}
