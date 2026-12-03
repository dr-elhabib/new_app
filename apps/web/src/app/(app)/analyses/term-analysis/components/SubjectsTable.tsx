'use client';

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { formatLevelAr, type SubjectStats } from '@oriachad/shared';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { deltaToneClass, formatAverageAr, formatDeltaAr, formatPercentAr } from '@/lib/dashboard-format';
import { cn } from '@/lib/utils';

const COLUMNS: DataTableColumn<SubjectStats>[] = [
  {
    key: 'subject',
    header: 'المادة',
    render: (s) => <span className="font-semibold text-slate-800">{s.nameAr}</span>,
  },
  {
    key: 'count',
    header: 'عدد العلامات',
    render: (s) => <span className="tabular-nums text-slate-700">{s.count}</span>,
  },
  {
    key: 'mean',
    header: 'المعدل',
    render: (s) => {
      if (s.mean === null) return '—';
      const below = s.mean < 10;
      return (
        <span
          className={cn(
            'inline-flex rounded-lg px-2 py-0.5 text-xs font-bold tabular-nums',
            below ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700',
          )}
        >
          {formatAverageAr(s.mean)}
        </span>
      );
    },
  },
  {
    key: 'pass',
    header: 'نسبة النجاح (≥ 10)',
    render: (s) => {
      if (s.passRate === null) return '—';
      const pct = Math.min(100, Math.max(0, Math.round(s.passRate)));
      const below = pct < 50;
      return (
        <div className="flex items-center gap-2.5 min-w-[130px]">
          <span className="w-10 text-xs font-semibold text-slate-700 tabular-nums">
            {formatPercentAr(s.passRate)}
          </span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
            <div
              className={cn('h-full rounded-full', below ? 'bg-rose-500' : 'bg-emerald-500')}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      );
    },
  },
  {
    key: 'rank',
    header: 'الرتبة',
    render: (s) => <span className="font-semibold text-slate-700 tabular-nums">{s.rankInLevel ?? '—'}</span>,
  },
  {
    key: 'progress',
    header: 'التطور',
    render: (s) => <span className={cn('tabular-nums', deltaToneClass(s.progress))}>{formatDeltaAr(s.progress)}</span>,
  },
];

/** Subjects grouped by scope pill (school-wide or level), searchable by subject name. */
export function SubjectsTable({ subjects }: { subjects: SubjectStats[] }) {
  const [query, setQuery] = useState('');

  const groups = useMemo(() => {
    const map = new Map<string, SubjectStats[]>();
    for (const s of subjects) {
      const key = s.levelCode ? formatLevelAr(s.levelCode) : 'المؤسسة (بيانات متوفرة)';
      map.set(key, [...(map.get(key) ?? []), s]);
    }
    return [...map.entries()];
  }, [subjects]);

  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const activeGroup = groups.find(([k]) => k === selectedGroup)?.[0] ?? groups[0]?.[0] ?? '';

  const normalized = query.trim();
  const visibleRows = useMemo(() => {
    const base = groups.find(([k]) => k === activeGroup)?.[1] ?? [];
    if (!normalized) return base;
    return base.filter((s) => s.nameAr.includes(normalized));
  }, [groups, activeGroup, normalized]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute end-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="بحث باسم المادة…"
            aria-label="بحث باسم المادة"
            className="h-8 w-56 rounded-xl border border-slate-200 bg-white pe-8 ps-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200"
          />
        </div>

        {groups.length > 1 && (
          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-50 p-1">
            {groups.map(([group]) => (
              <button
                key={group}
                type="button"
                onClick={() => setSelectedGroup(group)}
                className={cn(
                  'rounded-lg px-3 py-1 text-xs font-semibold transition-colors',
                  activeGroup === group
                    ? 'bg-[#1E293B] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900',
                )}
              >
                {group}
              </button>
            ))}
          </div>
        )}
      </div>

      <DataTable
        caption={activeGroup || 'المواد'}
        columns={COLUMNS}
        rows={visibleRows}
        rowKey={(s) => `${activeGroup}-${s.subjectCode}`}
      />
    </div>
  );
}
