'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { formatClassCodeAr, type StudentLine, type TermAnalysisResult } from '@oriachad/shared';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { deltaToneClass, formatAverageAr, formatDeltaAr } from '@/lib/dashboard-format';
import { cn } from '@/lib/utils';

const SOURCE_AR = { IMPORTED: 'رسمي', MANUAL: 'رسمي (مُدخل)', COMPUTED: 'محسوب' } as const;

type StatusFilter = 'ALL' | 'WITH_AVG' | 'MISSING';

function AverageWithCheck({ s }: { s: StudentLine }) {
  if (s.average === null) return <span className="text-slate-400">—</span>;
  const below = s.average < 10;
  const content = (
    <span className={cn('font-bold tabular-nums', below ? 'text-rose-600' : 'text-slate-900')}>
      {formatAverageAr(s.average)}
    </span>
  );
  if (!s.mismatch) return content;
  const hint = `المحسوب من العلامات: ${formatAverageAr(s.computed)}`;
  return (
    <>
      {content}
      <span className="ms-1 text-amber-700" title={hint}>
        ⚠<span className="sr-only">{hint}</span>
      </span>
    </>
  );
}

/** Every student: searchable, filterable by status & class, with links to student profiles. */
export function StudentsTable({
  result,
  classFilter,
  onClearClassFilter,
}: {
  result: TermAnalysisResult;
  classFilter?: number | null;
  onClearClassFilter?: () => void;
}) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const classCode = new Map(result.classes.map((c) => [c.classId, c.code]));
  const normalized = query.trim();

  const scoped = result.students.filter((s) => (classFilter ? s.classId === classFilter : true));
  const rows = scoped
    .filter((s) =>
      statusFilter === 'WITH_AVG'
        ? s.average !== null
        : statusFilter === 'MISSING'
          ? s.average === null
          : true,
    )
    .filter((s) => {
      if (!normalized) return true;
      const clsName = formatClassCodeAr(classCode.get(s.classId) ?? '');
      return s.nameAr.includes(normalized) || clsName.includes(normalized);
    })
    .sort((a, b) => (b.average ?? -1) - (a.average ?? -1));

  const columns: DataTableColumn<StudentLine>[] = [
    {
      key: 'name',
      header: 'التلميذ',
      render: (s) => (
        <Link href={`/data/students/${s.studentId}`} className="font-semibold text-slate-800 hover:text-sky-700 hover:underline">
          {s.nameAr}
        </Link>
      ),
    },
    {
      key: 'class',
      header: 'القسم',
      render: (s) => <span className="text-xs text-slate-600">{formatClassCodeAr(classCode.get(s.classId) ?? '')}</span>,
    },
    { key: 'average', header: 'معدل الفصل', render: (s) => <AverageWithCheck s={s} /> },
    {
      key: 'source',
      header: 'المصدر',
      render: (s) => {
        if (!s.source) {
          return (
            <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
              ناقص
            </span>
          );
        }
        const isOfficial = s.source === 'IMPORTED' || s.source === 'MANUAL';
        return (
          <span
            className={cn(
              'inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
              isOfficial
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-sky-200 bg-sky-50 text-sky-700',
            )}
          >
            {SOURCE_AR[s.source]}
          </span>
        );
      },
    },
    { key: 'rankClass', header: 'الرتبة في القسم', render: (s) => s.ranks.class ?? '—' },
    { key: 'rankLevel', header: 'الرتبة في المستوى', render: (s) => s.ranks.level ?? '—' },
    { key: 'progress', header: 'التطور', render: (s) => <span className={cn('tabular-nums', deltaToneClass(s.progress))}>{formatDeltaAr(s.progress)}</span> },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute end-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث عن تلميذ أو قسم…"
              aria-label="بحث عن تلميذ"
              className="h-8 w-56 rounded-xl border border-slate-200 bg-white pe-8 ps-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200"
            />
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-50 p-0.5">
            {(
              [
                { key: 'ALL', label: 'الكل' },
                { key: 'WITH_AVG', label: 'بمعدل' },
                { key: 'MISSING', label: 'ناقص' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setStatusFilter(opt.key)}
                className={cn(
                  'rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors',
                  statusFilter === opt.key
                    ? 'bg-[#1E293B] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {classFilter != null && onClearClassFilter && (
            <button
              type="button"
              onClick={onClearClassFilter}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-800 hover:bg-sky-100"
            >
              <span>القسم: {formatClassCodeAr(classCode.get(classFilter) ?? '')}</span>
              <span aria-hidden="true">×</span>
            </button>
          )}
        </div>

        <span className="text-xs text-slate-500 tabular-nums">
          عرض {rows.length} من {scoped.length} تلميذًا
        </span>
      </div>
      <DataTable caption="التلاميذ" columns={columns} rows={rows} rowKey={(s) => s.studentId} />
    </div>
  );
}
