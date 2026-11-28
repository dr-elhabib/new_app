'use client';

import {
  DEV_TODO_TRANSITIONS,
  type DevTodoStatus,
  type DevTodoSummaryView,
} from '@oriachad/shared';
import { AlertCircle, ArrowLeft, Bug, Link2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  DEV_TODO_PRIORITY_MAP,
  DEV_TODO_STAGE_MAP,
  DEV_TODO_STAGES,
  DEV_TODO_TYPE_MAP,
} from './dev-todo-stages';

export interface DevTodosBoardProps {
  items: DevTodoSummaryView[];
  countsByStatus: Record<DevTodoStatus, number>;
  loading?: boolean;
  error?: string | null;
  onSelect: (id: number) => void;
  onQuickTransition: (id: number, toStatus: DevTodoStatus) => void;
}

const SKELETON_COLUMNS = [0, 1, 2, 3, 4];

/** Five-stage Arabic Kanban board for the admin development cycle tracker. */
export function DevTodosBoard({
  items,
  countsByStatus,
  loading = false,
  error = null,
  onSelect,
  onQuickTransition,
}: DevTodosBoardProps) {
  if (error) {
    return (
      <div className="p-10 text-center bg-white">
        <div className="inline-flex flex-col items-center gap-2 text-red-600">
          <AlertCircle aria-hidden="true" className="size-6 opacity-80" />
          <span className="text-sm font-medium">{error}</span>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="p-4 bg-white" aria-busy="true">
        <p className="sr-only">جاري تحميل لوحة التطوير…</p>
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-3" aria-hidden="true">
          {SKELETON_COLUMNS.map((col) => (
            <div
              key={col}
              className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-3 min-h-[220px]"
            >
              <div className="h-5 w-24 rounded bg-slate-200/70 animate-pulse" />
              <div className="h-20 rounded-xl bg-white border border-slate-100 animate-pulse" />
              <div className="h-20 rounded-xl bg-white border border-slate-100 animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 bg-white">
      <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-3 items-start">
        {DEV_TODO_STAGES.map((stage) => {
          const columnItems = items.filter((item) => item.status === stage.key);
          const count = countsByStatus[stage.key] ?? columnItems.length;

          return (
            <section
              key={stage.key}
              data-testid={`stage-column-${stage.label}`}
              aria-label={stage.label}
              className={cn(
                'rounded-xl border p-3 flex flex-col gap-2.5 min-h-[260px]',
                stage.columnClass,
              )}
            >
              <header className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={cn('size-2 rounded-full shrink-0', stage.dotClass)} />
                  <h2 className="text-xs font-bold text-slate-800 truncate">{stage.label}</h2>
                </div>
                <span className="inline-flex items-center justify-center min-w-6 h-5 px-1.5 rounded-full bg-white border border-slate-200 text-[11px] font-bold text-slate-700 tabular-nums">
                  {count}
                </span>
              </header>

              {columnItems.length === 0 ? (
                <div className="flex-1 flex items-center justify-center py-8 text-center">
                  <span className="text-xs text-slate-400 font-medium">لا توجد عناصر</span>
                </div>
              ) : (
                <ul className="flex flex-col gap-2">
                  {columnItems.map((item) => {
                    const typeMeta = DEV_TODO_TYPE_MAP[item.type];
                    const priorityMeta = DEV_TODO_PRIORITY_MAP[item.priority];
                    const nextStageKey = DEV_TODO_TRANSITIONS[item.status][0];
                    const nextStageMeta = nextStageKey ? DEV_TODO_STAGE_MAP[nextStageKey] : null;

                    return (
                      <li
                        key={item.id}
                        className="rounded-xl border border-slate-200/90 bg-white p-3 shadow-2xs hover:border-slate-300 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => onSelect(item.id)}
                          className="w-full text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-lg"
                        >
                          <div className="flex flex-wrap items-center gap-1.5 mb-2">
                            <span
                              className={cn(
                                'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                                typeMeta.badgeClass,
                              )}
                            >
                              {typeMeta.label}
                            </span>
                            <span
                              className={cn(
                                'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                                priorityMeta.badgeClass,
                              )}
                            >
                              {priorityMeta.label}
                            </span>
                          </div>

                          <p className="text-xs font-bold text-slate-900 leading-relaxed line-clamp-2">
                            {item.title}
                          </p>

                          {(item.childBugCount > 0 || item.parentTodoId !== null) && (
                            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                              {item.childBugCount > 0 && (
                                <span className="inline-flex items-center gap-1 text-rose-700 font-medium">
                                  <Bug className="size-3" aria-hidden="true" />
                                  <span>{item.childBugCount} أخطاء</span>
                                </span>
                              )}
                              {item.parentTodoId !== null && (
                                <span className="inline-flex items-center gap-1 text-slate-500">
                                  <Link2 className="size-3" aria-hidden="true" />
                                  <span>مرتبط بمهمة #{item.parentTodoId}</span>
                                </span>
                              )}
                            </div>
                          )}
                        </button>

                        {nextStageMeta && (
                          <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-end">
                            <button
                              type="button"
                              onClick={() => onQuickTransition(item.id, nextStageMeta.key)}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                            >
                              <span>نقل إلى {nextStageMeta.label}</span>
                              <ArrowLeft className="size-3" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
