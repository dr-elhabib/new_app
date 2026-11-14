'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { FollowUpRow } from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { KanbanPipeline } from '@/components/odoo/KanbanPipeline';
import { type OdooViewType } from '@/components/odoo/ViewSwitcher';
import {
  OdooBadgeSelect,
  type OdooBadgeSelectOption,
  OdooProgressBar,
} from '@/components/odoo/inputs';
import { apiFetch } from '@/lib/api';
import { useUrlParam } from '@/lib/use-url-param';

const STATUS_AR: Record<FollowUpRow['status'], string> = {
  OPEN: 'مفتوحة',
  RESOLVED: 'محلولة',
  REFERRED: 'محالة',
};

const FILTER_BADGE_OPTIONS: OdooBadgeSelectOption[] = [
  { value: 'all', label: 'جميع الحالات' },
  { value: 'open', label: 'مفتوحة ونشطة' },
  { value: 'stale', label: 'متوقفة وبحاجة تدخل' },
  { value: 'closed', label: 'مكتملة ومحالة' },
];

export default function FollowUpsPage() {
  const [rows, setRows] = useState<FollowUpRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Search & view filter
  const [searchQuery, setSearchQuery] = useUrlParam('q', '');
  const [viewParam, setViewParam] = useUrlParam('view', 'kanban');
  const [currentView, setCurrentView] = useState<OdooViewType>(
    (viewParam as OdooViewType) || 'kanban',
  );

  const [filterState, setFilterState] = useState<'all' | 'open' | 'stale' | 'closed'>('all');

  useEffect(() => {
    apiFetch<FollowUpRow[]>('/follow-ups')
      .then(setRows)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'فشل التحميل.'));
  }, []);

  const handleViewChange = (v: OdooViewType) => {
    setCurrentView(v);
    setViewParam(v);
  };

  // Filter rows by search query and filter facet
  const filteredRows = rows.filter((r) => {
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const matchTitle = r.titleAr.toLowerCase().includes(q);
      const matchStudent = r.studentName.toLowerCase().includes(q);
      if (!matchTitle && !matchStudent) return false;
    }

    if (filterState === 'open') return r.status === 'OPEN' && !r.stale;
    if (filterState === 'stale') return r.status === 'OPEN' && r.stale;
    if (filterState === 'closed') return r.status !== 'OPEN';
    return true;
  });

  // Statistics for open/closed ratio progress bar
  const totalCount = rows.length;
  const closedCount = rows.filter((r) => r.status !== 'OPEN').length;
  const closedRatio = totalCount > 0 ? Math.round((closedCount / totalCount) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* 1. ControlPanel Header */}
      <ControlPanel
        breadcrumbs={[{ label: 'المتابعات' }]}
        primaryAction={{
          label: 'المقابلات الفردية',
          href: '/casework/interviews',
        }}
        searchPlaceholder="بحث بعنوان المتابعة أو اسم التلميذ…"
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filterOptions={[
          { id: 'all', label: 'جميع الحالات', active: filterState === 'all' },
          { id: 'open', label: 'مفتوحة ونشطة', active: filterState === 'open' },
          { id: 'stale', label: 'متوقفة وبحاجة تدخل', active: filterState === 'stale' },
          { id: 'closed', label: 'مكتملة ومحالة', active: filterState === 'closed' },
        ]}
        onFilterToggle={(id) => setFilterState(id as typeof filterState)}
        currentView={currentView}
        onViewChange={handleViewChange}
        availableViews={['kanban', 'list']}
      />

      {/* 2. Filter Pills and Progress Bar Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">التصفية:</span>
          <OdooBadgeSelect
            options={FILTER_BADGE_OPTIONS}
            value={filterState}
            onChange={(val) => setFilterState(val as typeof filterState)}
            size="sm"
          />
        </div>

        <div className="w-full sm:w-72 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>نسبة إغلاق الحالات ({closedCount} من {totalCount})</span>
            <span className="font-semibold text-foreground tabular-nums">{closedRatio}%</span>
          </div>
          <OdooProgressBar
            value={closedCount}
            max={totalCount || 1}
            variant="semantic"
            size="md"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* 2. Main Content: Kanban Pipeline or List View */}
      {currentView === 'kanban' ? (
        <KanbanPipeline items={filteredRows} />
      ) : (
        <div className="rounded-xl border border-border bg-card shadow-2xs overflow-hidden">
          {filteredRows.length === 0 ? (
            <div className="p-10 text-center text-xs text-muted-foreground">
              لا توجد متابعات مطابقة لشروط البحث
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {filteredRows.map((r) => (
                <li key={r.id}>
                  <Link
                    href={`/casework/follow-ups/${r.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-muted/40 transition-colors"
                  >
                    <div>
                      <div className="font-bold text-sm text-foreground">{r.titleAr}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">{r.studentName}</div>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      {r.stale && (
                        <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                          متوقفة
                        </span>
                      )}
                      <span className="rounded bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                        {STATUS_AR[r.status]}
                      </span>
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        آخر نشاط: {r.lastActivityOn}
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
