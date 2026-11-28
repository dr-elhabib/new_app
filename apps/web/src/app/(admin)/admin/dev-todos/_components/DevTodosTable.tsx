'use client';

import {
  DEV_TODO_TRANSITIONS,
  type DevTodoPriority,
  type DevTodoStatus,
  type DevTodoSummaryView,
} from '@oriachad/shared';
import { ArrowLeft, Bug, CheckCircle2, Eye, Link2, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ListPage, type ListPageColumn, type ListPageGroup } from '@/components/list-page';
import { cn } from '@/lib/utils';
import {
  DEV_TODO_PRIORITY_MAP,
  DEV_TODO_STAGE_MAP,
  DEV_TODO_STAGES,
  DEV_TODO_TYPE_MAP,
  formatDevTodoDateTime,
} from './dev-todo-stages';

export interface DevTodosTableProps {
  items: DevTodoSummaryView[];
  loading?: boolean;
  error?: string | null;
  groupByStage?: boolean;
  emptyAction?: React.ReactNode;
  onSelect: (id: number) => void;
  onQuickTransition: (id: number, toStatus: DevTodoStatus) => void;
}

const PRIORITY_RANK: Record<DevTodoPriority, number> = {
  low: 0,
  medium: 1,
  high: 2,
  critical: 3,
};

const STAGE_RANK: Record<DevTodoStatus, number> = {
  draft: 0,
  reported: 1,
  processing: 2,
  development: 3,
  published: 4,
};

function compareItems(
  a: DevTodoSummaryView,
  b: DevTodoSummaryView,
  sortBy: string,
  sortOrder: 'asc' | 'desc',
): number {
  let cmp = 0;
  switch (sortBy) {
    case 'title':
      cmp = a.title.localeCompare(b.title, 'ar');
      break;
    case 'type':
      cmp = DEV_TODO_TYPE_MAP[a.type].label.localeCompare(DEV_TODO_TYPE_MAP[b.type].label, 'ar');
      break;
    case 'status':
      cmp = STAGE_RANK[a.status] - STAGE_RANK[b.status];
      break;
    case 'priority':
      cmp = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      break;
    case 'childBugCount':
      cmp = a.childBugCount - b.childBugCount;
      break;
    case 'updatedAt':
    default:
      cmp = new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
      break;
  }
  return sortOrder === 'asc' ? cmp : -cmp;
}

/** Tabular list view for the admin development cycle tracker. */
export function DevTodosTable({
  items,
  loading = false,
  error = null,
  groupByStage = false,
  emptyAction,
  onSelect,
  onQuickTransition,
}: DevTodosTableProps) {
  const [sortBy, setSortBy] = useState<string>('updatedAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const sortedItems = useMemo(
    () => [...items].sort((a, b) => compareItems(a, b, sortBy, sortOrder)),
    [items, sortBy, sortOrder],
  );

  const groups = useMemo<ListPageGroup<DevTodoSummaryView>[] | undefined>(() => {
    if (!groupByStage) return undefined;
    return DEV_TODO_STAGES.map((stage) => ({
      key: stage.key,
      label: stage.label,
      items: sortedItems.filter((item) => item.status === stage.key),
    })).filter((group) => group.items.length > 0);
  }, [groupByStage, sortedItems]);

  const columns: ListPageColumn<DevTodoSummaryView>[] = [
    {
      key: 'title',
      label: 'العنصر',
      sortable: true,
      render: (item) => {
        const itemCode = `${item.type === 'bug' ? 'BUG' : 'DEV'}-${item.id}`;
        return (
          <div className="space-y-1 min-w-[200px]">
            <div className="flex items-center gap-2">
              <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500">
                {itemCode}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect(item.id);
                }}
                className="text-start font-semibold text-slate-900 hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded line-clamp-1"
              >
                {item.title}
              </button>
            </div>
            {item.parentTodoId !== null && (
              <div className="flex items-center gap-1 text-[11px] text-slate-500">
                <Link2 className="size-3 shrink-0" aria-hidden="true" />
                <span>مرتبط بمهمة #{item.parentTodoId}</span>
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'type',
      label: 'النوع',
      sortable: true,
      render: (item) => {
        const meta = DEV_TODO_TYPE_MAP[item.type];
        const TypeIcon = item.type === 'bug' ? Bug : Sparkles;
        return (
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
              meta.badgeClass,
            )}
          >
            <TypeIcon className="size-3" aria-hidden="true" />
            <span>{meta.label}</span>
          </span>
        );
      },
    },
    {
      key: 'status',
      label: 'المرحلة',
      sortable: true,
      render: (item) => {
        const meta = DEV_TODO_STAGE_MAP[item.status];
        return (
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
              meta.badgeClass,
            )}
          >
            <span className={cn('size-1.5 rounded-full shrink-0', meta.dotClass)} aria-hidden="true" />
            <span>{meta.label}</span>
          </span>
        );
      },
    },
    {
      key: 'priority',
      label: 'الأولوية',
      sortable: true,
      render: (item) => {
        const meta = DEV_TODO_PRIORITY_MAP[item.priority];
        return (
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
              meta.badgeClass,
            )}
          >
            <span className={cn('size-1.5 rounded-full shrink-0', meta.dotClass)} aria-hidden="true" />
            <span>{meta.label}</span>
          </span>
        );
      },
    },
    {
      key: 'childBugCount',
      label: 'الأخطاء المرتبطة',
      sortable: true,
      render: (item) =>
        item.childBugCount > 0 ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700 tabular-nums whitespace-nowrap">
            <Bug className="size-3" aria-hidden="true" />
            <span>{item.childBugCount}</span>
          </span>
        ) : (
          <span className="text-xs text-slate-300">—</span>
        ),
    },
    {
      key: 'updatedAt',
      label: 'آخر تحديث',
      sortable: true,
      render: (item) => (
        <span className="text-xs text-slate-500 whitespace-nowrap tabular-nums">
          {formatDevTodoDateTime(item.updatedAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'إجراءات',
      render: (item) => {
        const nextStageKey = DEV_TODO_TRANSITIONS[item.status][0];
        const nextStageMeta = nextStageKey ? DEV_TODO_STAGE_MAP[nextStageKey] : null;
        return (
          <div className="flex items-center gap-2 whitespace-nowrap">
            {item.status === 'published' ? (
              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                <span>تم النشر</span>
              </span>
            ) : (
              nextStageMeta && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onQuickTransition(item.id, nextStageMeta.key);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                >
                  <span>نقل إلى {nextStageMeta.label}</span>
                  <ArrowLeft className="size-3" aria-hidden="true" />
                </button>
              )
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(item.id);
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              <Eye className="size-3.5" aria-hidden="true" />
              <span>التفاصيل</span>
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <ListPage.Table
      columns={columns}
      items={sortedItems}
      groups={groups}
      getRowKey={(item) => item.id}
      loading={loading}
      error={error}
      sortBy={sortBy}
      sortOrder={sortOrder}
      onSort={(key, dir) => {
        setSortBy(key);
        setSortOrder(dir);
      }}
      onRowClick={(item) => onSelect(item.id)}
      loadingMessage="جاري تحميل قائمة التطوير…"
      emptyMessage="لا توجد مهام أو أخطاء مطابقة."
      emptyDescription="جرّب تغيير كلمات البحث أو إزالة بعض الفلاتر."
      emptyAction={emptyAction}
    />
  );
}
