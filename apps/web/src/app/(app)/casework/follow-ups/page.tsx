'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, FileText, FolderClosed, Plus, Radio, AlertTriangle } from 'lucide-react';
import type { FollowUpRow } from '@oriachad/shared';
import { ListPage, type ListPageColumn } from '@/components/list-page';
import { KanbanPipeline } from '@/components/odoo/KanbanPipeline';
import { type OdooViewType } from '@/components/odoo/ViewSwitcher';
import { useUrlParam } from '@/lib/use-url-param';
import { followUpsService } from '@/services/follow-ups.service';
import { FollowUpCreateModal } from './components/FollowUpCreateModal';

const PAGE_SIZE = 25;

const STATUS_AR: Record<FollowUpRow['status'], string> = {
  OPEN: 'مفتوحة',
  RESOLVED: 'محلولة',
  REFERRED: 'محالة',
};

const KIND_AR: Record<string, string> = { INDIVIDUAL: 'فردية', GROUP: 'جماعية' };

const QUICK_FILTERS = [
  { id: 'all', label: 'جميع الحالات' },
  { id: 'open', label: 'مفتوحة ونشطة' },
  { id: 'stale', label: 'متوقفة وبحاجة تدخل' },
  { id: 'closed', label: 'مكتملة ومحالة' },
] as const;

const SORT_OPTIONS = [
  { value: 'lastActivityOn:desc', label: 'آخر نشاط (الأحدث)' },
  { value: 'openedOn:desc', label: 'تاريخ الفتح (الأحدث)' },
  { value: 'number:desc', label: 'الرقم (تنازلي)' },
  { value: 'number:asc', label: 'الرقم (تصاعدي)' },
] as const;

export default function FollowUpsPage() {
  const router = useRouter();
  const [rows, setRows] = useState<FollowUpRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [searchQuery, setSearchQuery] = useUrlParam('q', '');
  const [viewParam, setViewParam] = useUrlParam('view', 'kanban');
  const [currentView, setCurrentView] = useState<OdooViewType>(
    (viewParam as OdooViewType) || 'kanban',
  );

  const [filterState, setFilterState] = useState<'all' | 'open' | 'stale' | 'closed'>('all');
  const [sortBy, setSortBy] = useState<string>('lastActivityOn');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const [newModalOpen, setNewModalOpen] = useState(false);
  const [stats, setStats] = useState({ total: 0, closed: 0 });
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    setError(null);
    const statusFilter =
      filterState === 'open'
        ? { status: 'OPEN' as const, stale: false }
        : filterState === 'stale'
          ? { status: 'OPEN' as const, stale: true }
          : filterState === 'closed'
            ? { status: 'CLOSED' as const }
            : {};

    const timer = setTimeout(() => {
      followUpsService
        .list({
          limit: 100,
          q: searchQuery,
          ...statusFilter,
          sortBy,
          sortOrder,
        })
        .then((res) => {
          setRows(res.items);
          setStats(res.stats);
        })
        .catch((e: unknown) => setError(e instanceof Error ? e.message : 'فشل التحميل.'))
        .finally(() => setLoading(false));
    }, searchQuery.trim() ? 300 : 0);
    return () => clearTimeout(timer);
  }, [searchQuery, filterState, sortBy, sortOrder, refreshKey]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, filterState, sortBy, sortOrder]);

  const handleFollowUpCreated = (createdId: number) => {
    setMsg({ type: 'ok', text: 'تم فتح المتابعة بنجاح.' });
    setRefreshKey((k) => k + 1);
    router.push(`/casework/follow-ups/${createdId}`);
  };

  const handleViewChange = (v: OdooViewType) => {
    setCurrentView(v);
    setViewParam(v);
  };

  const totalCount = stats?.total ?? 0;
  const closedCount = stats?.closed ?? 0;
  const openCount = rows.filter((r) => r.status === 'OPEN' && !r.stale).length;
  const staleCount = rows.filter((r) => r.status === 'OPEN' && r.stale).length;

  const paginatedRows = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return rows.slice(start, start + PAGE_SIZE);
  }, [rows, page]);

  const columns: ListPageColumn<FollowUpRow>[] = [
    {
      key: 'number',
      label: 'المتابعة',
      sortable: true,
      render: (r) => (
        <div>
          <Link
            href={`/casework/follow-ups/${r.id}`}
            className="font-bold text-sm text-slate-900 hover:text-blue-600 transition-colors block"
          >
            المتابعة رقم {r.number}
          </Link>
          <span className="text-xs text-slate-500">
            {r.kind === 'GROUP' ? r.groupName : r.studentName}
          </span>
        </div>
      ),
    },
    {
      key: 'kind',
      label: 'النوع',
      render: (r) => (
        <span
          className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
            r.kind === 'GROUP' ? 'bg-violet-100 text-violet-800' : 'bg-blue-100 text-blue-800'
          }`}
        >
          {KIND_AR[r.kind]}
        </span>
      ),
    },
    {
      key: 'studentName',
      label: 'التلميذ / المجموعة',
      render: (r) =>
        r.kind === 'GROUP' ? (
          <span className="text-xs font-medium text-slate-800">{r.groupName ?? '—'}</span>
        ) : (
          <Link
            href={`/data/students/${r.studentId}`}
            className="text-xs font-medium text-slate-800 hover:underline"
          >
            {r.studentName ?? '—'}
          </Link>
        ),
    },
    {
      key: 'diagnosisTitle',
      label: 'التشخيص',
      render: (r) => <span className="text-xs text-slate-500">{r.diagnosisTitle ?? '—'}</span>,
    },
    {
      key: 'status',
      label: 'الحالة',
      sortable: true,
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
            {STATUS_AR[r.status]}
          </span>
          {r.stale && (
            <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-xs font-bold text-amber-800">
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
      render: (r) => <span className="text-xs text-slate-500 tabular-nums">{r.openedOn}</span>,
    },
    {
      key: 'lastActivityOn',
      label: 'آخر نشاط',
      sortable: true,
      render: (r) => (
        <span className="text-xs text-slate-500 tabular-nums">{r.lastActivityOn || '—'}</span>
      ),
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      render: (r) => (
        <ListPage.RowActions
          primary={{
            label: 'عرض السجل',
            href: `/casework/follow-ups/${r.id}`,
            icon: <FileText className="size-3 text-slate-400" />,
          }}
        />
      ),
    },
  ];

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[{ label: 'المتابعة والإرشاد' }, { label: 'المتابعات' }]}
        title="المتابعات"
        subtitle="متابعة الحالات الفردية والجماعية ورصد التطور والتدخلات"
        actions={
          <>
            <Link
              href="/casework/interviews"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
            >
              سجل المقابلات
            </Link>
            <button
              type="button"
              onClick={() => setNewModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors"
            >
              <Plus className="size-3.5" />
              متابعة جديدة
            </button>
          </>
        }
      />

      <ListPage.Alert message={msg} onDismiss={() => setMsg(null)} />

      <ListPage.KpiRow>
        <ListPage.KpiCard
          label="إجمالي المتابعات"
          value={totalCount}
          loading={loading}
          tone="slate"
          active={filterState === 'all'}
          onClick={() => setFilterState('all')}
          icon={<FolderClosed className="size-4" />}
        />
        <ListPage.KpiCard
          label="مفتوحة ونشطة"
          value={openCount}
          loading={loading}
          tone="sky"
          active={filterState === 'open'}
          onClick={() => setFilterState(filterState === 'open' ? 'all' : 'open')}
          icon={<Radio className="size-4" />}
        />
        <ListPage.KpiCard
          label="متوقفة وبحاجة تدخل"
          value={staleCount}
          loading={loading}
          tone="amber"
          active={filterState === 'stale'}
          onClick={() => setFilterState(filterState === 'stale' ? 'all' : 'stale')}
          icon={<AlertTriangle className="size-4" />}
        />
        <ListPage.KpiCard
          label="مكتملة ومحالة"
          value={closedCount}
          loading={loading}
          tone="emerald"
          active={filterState === 'closed'}
          onClick={() => setFilterState(filterState === 'closed' ? 'all' : 'closed')}
          icon={<CheckCircle2 className="size-4" />}
        />
      </ListPage.KpiRow>

      <ListPage.Card>
        <ListPage.Toolbar
          search={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="بحث بعنوان المتابعة أو اسم التلميذ…"
          quickFilters={QUICK_FILTERS}
          activeQuickFilter={filterState}
          onQuickFilterChange={(id) => setFilterState(id as typeof filterState)}
          sortOptions={SORT_OPTIONS}
          sortValue={`${sortBy}:${sortOrder}`}
          onSortChange={(val) => {
            const [field, dir] = val.split(':') as [string, 'asc' | 'desc'];
            setSortBy(field);
            setSortOrder(dir);
          }}
          viewMode={currentView}
          onViewModeChange={handleViewChange}
          availableViews={['kanban', 'list']}
        />

        {currentView === 'kanban' ? (
          <ListPage.Kanban loading={loading} error={error} loadingMessage="جاري تحميل المتابعات…">
            <KanbanPipeline items={rows} />
          </ListPage.Kanban>
        ) : (
          <>
            <ListPage.Table
              columns={columns}
              items={paginatedRows}
              getRowKey={(r) => r.id}
              loading={loading}
              error={error}
              loadingMessage="جاري تحميل المتابعات…"
              emptyMessage="لا توجد متابعات مطابقة لشروط البحث"
              sortBy={sortBy}
              sortOrder={sortOrder}
              onSort={(key, direction) => {
                setSortBy(key);
                setSortOrder(direction);
              }}
            />
            <ListPage.Pagination
              page={page}
              limit={PAGE_SIZE}
              total={rows.length}
              onPageChange={setPage}
            />
          </>
        )}
      </ListPage.Card>

      <FollowUpCreateModal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        onSuccess={handleFollowUpCreated}
        onError={(text) => setMsg({ type: 'err', text })}
      />
    </ListPage>
  );
}
