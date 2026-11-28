'use client';

import {
  DEV_TODO_PRIORITIES,
  type DevTodoListQueryInput,
  type DevTodoPriority,
  type DevTodoStatus,
  type DevTodoType,
} from '@oriachad/shared';
import { Bug, CheckCircle2, Code2, FileText, Plus, RotateCcw, Wrench } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { ListPage, type QuickFilterOption } from '@/components/list-page';
import { Button } from '@/components/ui/button';
import { DevTodosProvider, useDevTodos } from '@/context/dev-todos-context';
import {
  DEV_TODO_PRIORITY_MAP,
  DEV_TODO_STAGE_MAP,
  DEV_TODO_STAGES,
} from './_components/dev-todo-stages';
import { DevTodoFormModal } from './_components/DevTodoFormModal';
import { DevTodosBoard } from './_components/DevTodosBoard';
import { DevTodosTable } from './_components/DevTodosTable';

type ViewMode = 'board' | 'list';
type TypeFilter = 'all' | DevTodoType;
type PriorityFilter = 'all' | DevTodoPriority;
type StatusFilter = 'all' | DevTodoStatus;

const TYPE_QUICK_FILTERS: QuickFilterOption[] = [
  { id: 'all', label: 'الكل' },
  { id: 'feature', label: 'مزايا' },
  { id: 'bug', label: 'أخطاء' },
];

function DevTodosContent() {
  const router = useRouter();
  const { items, countsByStatus, loading, loadError, loadBoard, loadList, transitionTodo } =
    useDevTodos();

  const [viewMode, setViewMode] = useState<ViewMode>('board');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [groupByStage, setGroupByStage] = useState(false);
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [defaultInitialStatus, setDefaultInitialStatus] = useState<'draft' | 'reported'>('reported');
  const [alertMessage, setAlertMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  const activeFilters = useMemo<Partial<DevTodoListQueryInput>>(() => {
    const query: Partial<DevTodoListQueryInput> = {};
    if (typeFilter !== 'all') query.type = typeFilter;
    if (priorityFilter !== 'all') query.priority = priorityFilter;
    if (viewMode === 'list' && statusFilter !== 'all') query.status = statusFilter;
    if (search.trim()) query.search = search.trim();
    return query;
  }, [typeFilter, priorityFilter, statusFilter, viewMode, search]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    typeFilter !== 'all' ||
    priorityFilter !== 'all' ||
    (viewMode === 'list' && statusFilter !== 'all');

  const resetAllFilters = () => {
    setSearch('');
    setTypeFilter('all');
    setPriorityFilter('all');
    setStatusFilter('all');
  };

  const handleKpiSelect = (targetStatus: StatusFilter) => {
    if (targetStatus === 'all') {
      setStatusFilter('all');
      return;
    }
    if (viewMode === 'list' && statusFilter === targetStatus) {
      setStatusFilter('all');
      return;
    }
    setStatusFilter(targetStatus);
    if (viewMode === 'board') {
      setViewMode('list');
    }
  };

  useEffect(() => {
    const run = () => {
      if (viewMode === 'board') {
        void loadBoard(activeFilters);
      } else {
        void loadList(activeFilters);
      }
    };

    if (!search.trim()) {
      run();
      return;
    }

    const timer = setTimeout(run, 250);
    return () => clearTimeout(timer);
  }, [viewMode, activeFilters, search, loadBoard, loadList]);

  const totalCount = useMemo(
    () => Object.values(countsByStatus).reduce((sum, count) => sum + count, 0),
    [countsByStatus],
  );

  const handleQuickTransition = async (id: number, toStatus: DevTodoStatus) => {
    try {
      await transitionTodo(id, { toStatus });
      setAlertMessage({
        type: 'ok',
        text: `تم نقل العنصر إلى مرحلة "${DEV_TODO_STAGE_MAP[toStatus].label}".`,
      });
    } catch (err: unknown) {
      setAlertMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر تغيير المرحلة.',
      });
    }
  };

  return (
    <ListPage>
      <ListPage.Header
        title="تتبع التطوير والأخطاء"
        subtitle="إدارة المزايا والأخطاء البرمجية عبر مراحل التطوير من المسودة حتى النشر"
        breadcrumbs={[{ label: 'الإدارة', href: '/admin' }, { label: 'تتبع التطوير والأخطاء' }]}
        actions={
          <Button
            type="button"
            onClick={() => {
              setDefaultInitialStatus('reported');
              setFormModalOpen(true);
            }}
            className="gap-1.5 rounded-xl"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>مهمة جديدة</span>
          </Button>
        }
      />

      <ListPage.Alert message={alertMessage} onDismiss={() => setAlertMessage(null)} />

      <ListPage.KpiRow columns={5}>
        <ListPage.KpiCard
          label="إجمالي العناصر"
          value={totalCount}
          loading={loading}
          active={viewMode === 'list' && statusFilter === 'all'}
          onClick={() => handleKpiSelect('all')}
          icon={<FileText className="size-4" />}
        />
        <ListPage.KpiCard
          label="مُبلّغ عنه"
          value={countsByStatus.reported}
          loading={loading}
          tone="amber"
          active={viewMode === 'list' && statusFilter === 'reported'}
          onClick={() => handleKpiSelect('reported')}
          icon={<Bug className="size-4" />}
        />
        <ListPage.KpiCard
          label="قيد المعالجة"
          value={countsByStatus.processing}
          loading={loading}
          tone="sky"
          active={viewMode === 'list' && statusFilter === 'processing'}
          onClick={() => handleKpiSelect('processing')}
          icon={<Wrench className="size-4" />}
        />
        <ListPage.KpiCard
          label="قيد التطوير"
          value={countsByStatus.development}
          loading={loading}
          tone="violet"
          active={viewMode === 'list' && statusFilter === 'development'}
          onClick={() => handleKpiSelect('development')}
          icon={<Code2 className="size-4" />}
        />
        <ListPage.KpiCard
          label="منشور"
          value={countsByStatus.published}
          loading={loading}
          tone="emerald"
          active={viewMode === 'list' && statusFilter === 'published'}
          onClick={() => handleKpiSelect('published')}
          icon={<CheckCircle2 className="size-4" />}
        />
      </ListPage.KpiRow>

      <ListPage.Card>
        <ListPage.Toolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="بحث في العنوان أو الوصف…"
          quickFilters={TYPE_QUICK_FILTERS}
          activeQuickFilter={typeFilter}
          onQuickFilterChange={(id) => setTypeFilter(id as TypeFilter)}
          filtersSlot={
            <div className="flex flex-wrap items-center gap-2">
              {viewMode === 'list' && (
                <select
                  aria-label="تصفية حسب المرحلة"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                  className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400/30"
                >
                  <option value="all">كل المراحل</option>
                  {DEV_TODO_STAGES.map((stage) => (
                    <option key={stage.key} value={stage.key}>
                      {stage.label}
                    </option>
                  ))}
                </select>
              )}
              <select
                aria-label="تصفية حسب الأولوية"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value as PriorityFilter)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400/30"
              >
                <option value="all">كل الأولويات</option>
                {DEV_TODO_PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {DEV_TODO_PRIORITY_MAP[priority].label}
                  </option>
                ))}
              </select>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  <span>مسح الفلاتر</span>
                </button>
              )}
            </div>
          }
          groupByToggle={
            viewMode === 'list'
              ? {
                  label: 'تجميع حسب المرحلة',
                  active: groupByStage,
                  onToggle: () => setGroupByStage((prev) => !prev),
                }
              : undefined
          }
          viewMode={viewMode === 'board' ? 'kanban' : 'list'}
          onViewModeChange={(nextView) => setViewMode(nextView === 'kanban' ? 'board' : 'list')}
          availableViews={['kanban', 'list']}
        />

        {viewMode === 'board' ? (
          <DevTodosBoard
            items={items}
            countsByStatus={countsByStatus}
            loading={loading}
            error={loadError}
            onSelect={(id) => router.push(`/admin/dev-todos/${id}`)}
            onQuickTransition={(id, toStatus) => {
              void handleQuickTransition(id, toStatus);
            }}
            onQuickCreate={(initialStatus) => {
              setDefaultInitialStatus(initialStatus);
              setFormModalOpen(true);
            }}
          />
        ) : (
          <DevTodosTable
            items={items}
            loading={loading}
            error={loadError}
            groupByStage={groupByStage}
            emptyAction={
              hasActiveFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={resetAllFilters}
                  className="gap-1.5 rounded-xl text-xs"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  <span>إعادة ضبط الفلاتر</span>
                </Button>
              ) : undefined
            }
            onSelect={(id) => router.push(`/admin/dev-todos/${id}`)}
            onQuickTransition={(id, toStatus) => {
              void handleQuickTransition(id, toStatus);
            }}
          />
        )}
      </ListPage.Card>

      <DevTodoFormModal
        open={formModalOpen}
        onClose={() => {
          setFormModalOpen(false);
        }}
        defaultInitialStatus={defaultInitialStatus}
        onSuccess={() => {
          setAlertMessage({
            type: 'ok',
            text: 'تم إنشاء العنصر بنجاح.',
          });
        }}
      />
    </ListPage>
  );
}

/** Admin development cycle tracker page. */
export default function AdminDevTodosPage() {
  return (
    <DevTodosProvider>
      <DevTodosContent />
    </DevTodosProvider>
  );
}
