'use client';

import {
  DEV_TODO_PRIORITIES,
  type DevTodoDetailView,
  type DevTodoListQueryInput,
  type DevTodoPriority,
  type DevTodoStatus,
  type DevTodoType,
} from '@oriachad/shared';
import { Bug, CheckCircle2, Code2, FileText, Plus, Wrench } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ListPage, type QuickFilterOption } from '@/components/list-page';
import { Button } from '@/components/ui/button';
import { DevTodosProvider, useDevTodos } from '@/context/dev-todos-context';
import { DEV_TODO_PRIORITY_MAP, DEV_TODO_STAGE_MAP } from './_components/dev-todo-stages';
import { DevTodoDetailDrawer } from './_components/DevTodoDetailDrawer';
import { DevTodoFormModal } from './_components/DevTodoFormModal';
import { DevTodosBoard } from './_components/DevTodosBoard';
import { DevTodosTable } from './_components/DevTodosTable';

type ViewMode = 'board' | 'list';
type TypeFilter = 'all' | DevTodoType;
type PriorityFilter = 'all' | DevTodoPriority;

const TYPE_QUICK_FILTERS: QuickFilterOption[] = [
  { id: 'all', label: 'الكل' },
  { id: 'feature', label: 'مزايا' },
  { id: 'bug', label: 'أخطاء' },
];

function DevTodosContent() {
  const { items, countsByStatus, loading, error, loadBoard, loadList, transitionTodo } =
    useDevTodos();

  const [viewMode, setViewMode] = useState<ViewMode>('board');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingTodo, setEditingTodo] = useState<DevTodoDetailView | null>(null);
  const [selectedTodoId, setSelectedTodoId] = useState<number | null>(null);
  const [detailRefreshKey, setDetailRefreshKey] = useState(0);
  const [alertMessage, setAlertMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  const activeFilters = useMemo<Partial<DevTodoListQueryInput>>(() => {
    const query: Partial<DevTodoListQueryInput> = {};
    if (typeFilter !== 'all') query.type = typeFilter;
    if (priorityFilter !== 'all') query.priority = priorityFilter;
    if (search.trim()) query.search = search.trim();
    return query;
  }, [typeFilter, priorityFilter, search]);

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
              setEditingTodo(null);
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

      <ListPage.KpiRow>
        <ListPage.KpiCard
          label="إجمالي العناصر"
          value={totalCount}
          loading={loading}
          icon={<FileText className="size-4" />}
        />
        <ListPage.KpiCard
          label="مُبلّغ عنه"
          value={countsByStatus.reported}
          loading={loading}
          tone="amber"
          icon={<Bug className="size-4" />}
        />
        <ListPage.KpiCard
          label="قيد المعالجة"
          value={countsByStatus.processing}
          loading={loading}
          icon={<Wrench className="size-4" />}
        />
        <ListPage.KpiCard
          label="قيد التطوير"
          value={countsByStatus.development}
          loading={loading}
          icon={<Code2 className="size-4" />}
        />
        <ListPage.KpiCard
          label="منشور"
          value={countsByStatus.published}
          loading={loading}
          tone="emerald"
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
            error={error}
            onSelect={setSelectedTodoId}
            onQuickTransition={(id, toStatus) => {
              void handleQuickTransition(id, toStatus);
            }}
          />
        ) : (
          <DevTodosTable
            items={items}
            countsByStatus={countsByStatus}
            loading={loading}
            error={error}
            onSelect={setSelectedTodoId}
            onQuickTransition={(id, toStatus) => {
              void handleQuickTransition(id, toStatus);
            }}
          />
        )}
      </ListPage.Card>

      <DevTodoDetailDrawer
        open={selectedTodoId !== null}
        todoId={selectedTodoId}
        refreshKey={detailRefreshKey}
        onClose={() => setSelectedTodoId(null)}
        onSelectTodo={(id) => setSelectedTodoId(id)}
        onEdit={(todo) => {
          setEditingTodo(todo);
          setFormModalOpen(true);
        }}
      />

      <DevTodoFormModal
        open={formModalOpen}
        onClose={() => {
          setFormModalOpen(false);
          setEditingTodo(null);
        }}
        todo={editingTodo}
        onSuccess={() => {
          if (editingTodo) {
            setDetailRefreshKey((prev) => prev + 1);
          }
          setAlertMessage({
            type: 'ok',
            text: editingTodo ? 'تم تحديث العنصر بنجاح.' : 'تم إنشاء العنصر بنجاح.',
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
