'use client';

import {
  DEV_TODO_TRANSITIONS,
  type DevTodoStatus,
  type DevTodoSummaryView,
} from '@oriachad/shared';
import { ArrowLeft, Bug, Eye, Link2 } from 'lucide-react';
import { ListPage, type ListPageColumn } from '@/components/list-page';
import { cn } from '@/lib/utils';
import {
  DEV_TODO_PRIORITY_MAP,
  DEV_TODO_STAGE_MAP,
  DEV_TODO_TYPE_MAP,
  formatDevTodoDateTime,
} from './dev-todo-stages';

export interface DevTodosTableProps {
  items: DevTodoSummaryView[];
  countsByStatus: Record<DevTodoStatus, number>;
  loading?: boolean;
  error?: string | null;
  onSelect: (id: number) => void;
  onQuickTransition: (id: number, toStatus: DevTodoStatus) => void;
}

/** Tabular list view for the admin development cycle tracker. */
export function DevTodosTable({
  items,
  loading = false,
  error = null,
  onSelect,
  onQuickTransition,
}: DevTodosTableProps) {
  const columns: ListPageColumn<DevTodoSummaryView>[] = [
    {
      key: 'title',
      label: 'العنصر',
      render: (item) => (
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => onSelect(item.id)}
            className="text-start font-semibold text-slate-900 hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded"
          >
            {item.title}
          </button>
          {item.parentTodoId !== null && (
            <div className="flex items-center gap-1 text-[11px] text-slate-500">
              <Link2 className="size-3" aria-hidden="true" />
              <span>مرتبط بمهمة #{item.parentTodoId}</span>
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'type',
      label: 'النوع',
      render: (item) => {
        const meta = DEV_TODO_TYPE_MAP[item.type];
        return (
          <span
            className={cn(
              'inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold',
              meta.badgeClass,
            )}
          >
            {meta.label}
          </span>
        );
      },
    },
    {
      key: 'status',
      label: 'المرحلة',
      render: (item) => {
        const meta = DEV_TODO_STAGE_MAP[item.status];
        return (
          <span
            className={cn(
              'inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold',
              meta.badgeClass,
            )}
          >
            {meta.label}
          </span>
        );
      },
    },
    {
      key: 'priority',
      label: 'الأولوية',
      render: (item) => {
        const meta = DEV_TODO_PRIORITY_MAP[item.priority];
        return (
          <span
            className={cn(
              'inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold',
              meta.badgeClass,
            )}
          >
            {meta.label}
          </span>
        );
      },
    },
    {
      key: 'childBugCount',
      label: 'الأخطاء المرتبطة',
      render: (item) =>
        item.childBugCount > 0 ? (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 tabular-nums">
            <Bug className="size-3.5" aria-hidden="true" />
            {item.childBugCount}
          </span>
        ) : (
          <span className="text-xs text-slate-400">0</span>
        ),
    },
    {
      key: 'updatedAt',
      label: 'آخر تحديث',
      render: (item) => (
        <span className="text-xs text-slate-500">{formatDevTodoDateTime(item.updatedAt)}</span>
      ),
    },
    {
      key: 'actions',
      label: 'إجراءات',
      render: (item) => {
        const nextStageKey = DEV_TODO_TRANSITIONS[item.status][0];
        const nextStageMeta = nextStageKey ? DEV_TODO_STAGE_MAP[nextStageKey] : null;
        return (
          <div className="flex items-center gap-2">
            {nextStageMeta && (
              <button
                type="button"
                onClick={() => onQuickTransition(item.id, nextStageMeta.key)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                <span>نقل إلى {nextStageMeta.label}</span>
                <ArrowLeft className="size-3" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelect(item.id)}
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
      items={items}
      getRowKey={(item) => item.id}
      loading={loading}
      error={error}
      loadingMessage="جاري تحميل قائمة التطوير…"
      emptyMessage="لا توجد مهام أو أخطاء مطابقة."
    />
  );
}
