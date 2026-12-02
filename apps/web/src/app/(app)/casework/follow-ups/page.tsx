'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { studioUrl } from '@/lib/studio-url';
import { useRouter } from 'next/navigation';
import { AlertTriangle, CheckCircle2, FileText, FolderClosed, Plus, Radio, Users } from 'lucide-react';
import type { FollowUpRow } from '@oriachad/shared';
import { ListPage, type ListPageColumn } from '@/components/list-page';
import { KanbanPipeline } from '@/components/odoo/KanbanPipeline';
import { type OdooViewType } from '@/components/odoo/ViewSwitcher';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { useUrlParam } from '@/lib/use-url-param';
import { getInitials } from '@/lib/utils';
import { followUpsService } from '@/services/follow-ups.service';
import { FollowUpFormModal } from '@/components/follow-ups/FollowUpFormModal';

const PAGE_SIZE = 25;

const STATUS_AR: Record<FollowUpRow['status'], string> = {
  OPEN: 'مفتوحة',
  RESOLVED: 'محلولة',
  REFERRED: 'محالة',
};

const STATUS_STYLE: Record<FollowUpRow['status'], { badge: string; dot: string }> = {
  OPEN: {
    badge: 'border-sky-200 bg-sky-50 text-sky-700',
    dot: 'bg-sky-500',
  },
  RESOLVED: {
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
  },
  REFERRED: {
    badge: 'border-violet-200 bg-violet-50 text-violet-700',
    dot: 'bg-violet-500',
  },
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
  const [viewParam, setViewParam] = useUrlParam('view', 'list');
  const [currentView, setCurrentView] = useState<OdooViewType>(
    (viewParam as OdooViewType) || 'list',
  );

  const [filterState, setFilterState] = useState<'all' | 'open' | 'stale' | 'closed'>('all');
  const [sortBy, setSortBy] = useState<string>('lastActivityOn');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const [newModalOpen, setNewModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<FollowUpRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<number | null>(null);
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

  const handleDeleteFollowUp = async () => {
    if (deleteTarget === null) return;
    try {
      await followUpsService.remove(deleteTarget);
      setMsg({ type: 'ok', text: 'تم إلغاء المتابعة بنجاح.' });
      setRefreshKey((k) => k + 1);
    } catch (err: unknown) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'فشل إلغاء المتابعة.' });
    } finally {
      setDeleteTarget(null);
    }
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
      cellClassName: 'whitespace-nowrap',
      render: (r) => (
        <Link
          href={`/casework/follow-ups/${r.id}`}
          className="group inline-flex items-center gap-2 font-bold text-sm text-slate-900 hover:text-blue-600 transition-colors"
        >
          <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-500 tabular-nums group-hover:border-blue-200 group-hover:text-blue-600 transition-colors">
            #{r.number}
          </span>
          <span>المتابعة رقم {r.number}</span>
        </Link>
      ),
    },
    {
      key: 'kind',
      label: 'النوع',
      cellClassName: 'whitespace-nowrap',
      render: (r) => (
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
            r.kind === 'GROUP'
              ? 'border-violet-200 bg-violet-50 text-violet-700'
              : 'border-blue-200 bg-blue-50 text-blue-700'
          }`}
        >
          {KIND_AR[r.kind]}
        </span>
      ),
    },
    {
      key: 'studentName',
      label: 'التلميذ / المجموعة',
      cellClassName: 'whitespace-nowrap',
      render: (r) =>
        r.kind === 'GROUP' ? (
          <Link
            href={r.groupId ? `/casework/groups/${r.groupId}` : '/casework/groups'}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 hover:text-blue-600 transition-colors"
          >
            <span className="flex size-6 items-center justify-center rounded-full bg-violet-50 border border-violet-100 text-violet-700 shrink-0">
              <Users className="size-3.5" />
            </span>
            <span>{r.groupName ?? '—'}</span>
          </Link>
        ) : (
          <Link
            href={`/data/students/${r.studentId}`}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 hover:text-blue-600 transition-colors"
          >
            <span className="flex size-6 items-center justify-center rounded-full bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-700 shrink-0">
              {getInitials(r.studentName ?? '', false)}
            </span>
            <span>{r.studentName ?? '—'}</span>
          </Link>
        ),
    },
    {
      key: 'diagnosisTitle',
      label: 'التشخيص',
      render: (r) =>
        r.diagnosisCategory || r.diagnosisTitle ? (
          <div className="flex items-center gap-2 max-w-[260px]" title={r.diagnosisTitle ?? undefined}>
            {r.diagnosisCategory && (
              <span className="shrink-0 rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700">
                {r.diagnosisCategory}
              </span>
            )}
            {r.diagnosisTitle && (
              <span className="truncate text-xs text-slate-600">{r.diagnosisTitle}</span>
            )}
          </div>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'status',
      label: 'الحالة',
      sortable: true,
      cellClassName: 'whitespace-nowrap',
      render: (r) => {
        const st = STATUS_STYLE[r.status];
        return (
          <div className="flex items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${st.badge}`}
            >
              <span className={`size-1.5 rounded-full ${st.dot}`} aria-hidden="true" />
              <span>{STATUS_AR[r.status]}</span>
            </span>
            {r.stale && (
              <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-xs font-bold text-amber-800">
                متوقفة
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'openedOn',
      label: 'تاريخ الفتح',
      sortable: true,
      cellClassName: 'whitespace-nowrap',
      render: (r) => (
        <span dir="ltr" className="inline-block text-xs text-slate-500 tabular-nums">
          {r.openedOn}
        </span>
      ),
    },
    {
      key: 'lastActivityOn',
      label: 'آخر نشاط',
      sortable: true,
      cellClassName: 'whitespace-nowrap',
      render: (r) => (
        <span dir="ltr" className="inline-block text-xs text-slate-500 tabular-nums">
          {r.lastActivityOn || '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'الإجراءات',
      cellClassName: 'whitespace-nowrap',
      render: (r) => (
        <ListPage.RowActions
          primary={{
            label: 'عرض',
            href: `/casework/follow-ups/${r.id}`,
            icon: <FileText className="size-3 text-slate-400" />,
          }}
          menuItems={[
            { label: 'تعديل', onClick: () => setEditingRow(r) },
            {
              label: 'إلغاء',
              variant: 'danger' as const,
              onClick: () => setDeleteTarget(r.id),
            },
          ]}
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
              href={studioUrl('follow-ups-report', '/follow-ups?limit=100', 'تقرير حالات المتابعة', '/casework/follow-ups')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
            >
              طباعة
            </Link>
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
          availableViews={['list', 'kanban']}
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

      <OdooConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        variant="danger"
        title="تأكيد إلغاء المتابعة"
        description="هل أنت متأكد من رغبتك في إلغاء هذه المتابعة؟"
        confirmLabel="تأكيد الإلغاء"
        onConfirm={handleDeleteFollowUp}
      />

      <FollowUpFormModal
        open={newModalOpen || editingRow !== null}
        followUp={editingRow}
        onClose={() => {
          setNewModalOpen(false);
          setEditingRow(null);
        }}
        onSuccess={(row) => {
          if (editingRow) {
            setMsg({ type: 'ok', text: 'تم تحديث المتابعة بنجاح.' });
            setRefreshKey((k) => k + 1);
          } else {
            handleFollowUpCreated(row.id);
          }
        }}
        onError={(text) => setMsg({ type: 'err', text })}
      />
    </ListPage>
  );
}
