'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { FollowUpRow } from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { KanbanPipeline } from '@/components/odoo/KanbanPipeline';
import { type OdooViewType } from '@/components/odoo/ViewSwitcher';
import { OdooListView, type OdooListColumn } from '@/components/odoo/views';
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

type FollowUpListItem = Omit<FollowUpRow, 'id'> & { id: string };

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
  const [groupByStatus, setGroupByStatus] = useState(false);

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

  const columns: OdooListColumn<FollowUpListItem>[] = [
    {
      key: 'titleAr',
      label: 'عنوان المتابعة',
      sortable: true,
      render: (_val, r) => (
        <div>
          <Link
            href={`/casework/follow-ups/${r.id}`}
            className="font-bold text-sm text-foreground hover:text-primary transition-colors block"
          >
            {r.titleAr}
          </Link>
          <span className="text-xs text-muted-foreground">{r.studentName}</span>
        </div>
      ),
    },
    {
      key: 'studentName',
      label: 'التلميذ',
      sortable: true,
      render: (_val, r) => (
        <Link
          href={`/students/${r.studentId}`}
          className="text-xs font-medium text-foreground hover:underline"
        >
          {r.studentName}
        </Link>
      ),
    },
    {
      key: 'status',
      label: 'الحالة',
      sortable: true,
      render: (_val, r) => (
        <div className="flex items-center gap-1.5">
          <span className="rounded bg-secondary px-2 py-0.5 text-xs font-semibold text-secondary-foreground">
            {STATUS_AR[r.status]}
          </span>
          {r.stale && (
            <span className="rounded bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-800">
              متوقفة
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'openedOn',
      label: 'تاريخ الفتح',
      sortable: true,
      render: (_val, r) => (
        <span className="text-xs text-muted-foreground tabular-nums">{r.openedOn}</span>
      ),
    },
    {
      key: 'lastActivityOn',
      label: 'آخر نشاط',
      sortable: true,
      render: (_val, r) => (
        <span className="text-xs text-muted-foreground tabular-nums">
          {r.lastActivityOn || '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'إجراءات',
      render: (_val, r) => (
        <Link
          href={`/casework/follow-ups/${r.id}`}
          className="text-xs font-medium text-primary hover:underline"
        >
          عرض السجل ←
        </Link>
      ),
    },
  ];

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
        onFilterToggle={(id) => setFilterState((prev) => (prev === id ? 'all' : (id as typeof filterState)))}
        groupByOptions={[
          { id: 'status', label: 'الحالة والمآل', active: groupByStatus },
        ]}
        onGroupByToggle={(id) => {
          if (id === 'status') setGroupByStatus((prev) => !prev);
        }}
        activeFilters={
          filterState !== 'all'
            ? [
                {
                  id: filterState,
                  label: FILTER_BADGE_OPTIONS.find((o) => o.value === filterState)?.label || filterState,
                },
              ]
            : []
        }
        onFilterRemove={() => setFilterState('all')}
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

      {/* 3. Main Content: Kanban Pipeline or List View */}
      {currentView === 'kanban' ? (
        <KanbanPipeline items={filteredRows} />
      ) : (
        <OdooListView<FollowUpListItem>
          columns={columns}
          data={filteredRows.map((r) => ({ ...r, id: String(r.id) }))}
          emptyMessage="لا توجد متابعات مطابقة لشروط البحث"
        />
      )}
    </div>
  );
}
