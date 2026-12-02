import { formatClassCodeAr, type StudentLine, type TermAnalysisResult } from '@oriachad/shared';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { formatAverageAr, formatDeltaAr } from '@/lib/dashboard-format';

const SOURCE_AR = { IMPORTED: 'رسمي', MANUAL: 'رسمي (مُدخل)', COMPUTED: 'محسوب' } as const;

function AverageWithCheck({ s }: { s: StudentLine }) {
  if (!s.mismatch) return <>{formatAverageAr(s.average)}</>;
  const hint = `المحسوب من العلامات: ${formatAverageAr(s.computed)}`;
  return (
    <>
      {formatAverageAr(s.average)}
      <span className="ms-1 text-amber-700" title={hint}>
        ⚠<span className="sr-only">{hint}</span>
      </span>
    </>
  );
}

/** Every student: average and where it comes from, ranks, and progress since the previous term. */
export function StudentsTable({ result }: { result: TermAnalysisResult }) {
  const classCode = new Map(result.classes.map((c) => [c.classId, c.code]));
  const rows = [...result.students].sort((a, b) => (b.average ?? -1) - (a.average ?? -1));
  const columns: DataTableColumn<StudentLine>[] = [
    { key: 'name', header: 'التلميذ', render: (s) => <span className="font-semibold text-slate-800">{s.nameAr}</span> },
    { key: 'class', header: 'القسم', render: (s) => formatClassCodeAr(classCode.get(s.classId) ?? '') },
    { key: 'average', header: 'معدل الفصل', render: (s) => <AverageWithCheck s={s} /> },
    { key: 'source', header: 'المصدر', render: (s) => (s.source ? SOURCE_AR[s.source] : 'ناقص') },
    { key: 'rankClass', header: 'الرتبة في القسم', render: (s) => s.ranks.class ?? '—' },
    { key: 'rankLevel', header: 'الرتبة في المستوى', render: (s) => s.ranks.level ?? '—' },
    { key: 'progress', header: 'التطور', render: (s) => formatDeltaAr(s.progress) },
  ];
  return <DataTable caption="التلاميذ" columns={columns} rows={rows} rowKey={(s) => s.studentId} />;
}
