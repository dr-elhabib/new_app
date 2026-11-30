'use client';

import {
  type DevTodoStatus,
  type DevTodoStatusView,
  type DevTodoSummaryView,
} from '@oriachad/shared';
import {
  AlertCircle,
  ArrowLeft,
  Bug,
  CheckCircle2,
  Link2,
  Plus,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  DEFAULT_DEV_TODO_STATUSES,
  DEV_TODO_PRIORITY_MAP,
  DEV_TODO_TYPE_MAP,
  formatDevTodoDateTime,
  getTransitionTargets,
  resolveStageMeta,
  toStageMeta,
} from './dev-todo-stages';

export interface DevTodosBoardProps {
  items: DevTodoSummaryView[];
  countsByStatus: Record<DevTodoStatus, number>;
  statuses?: DevTodoStatusView[];
  loading?: boolean;
  error?: string | null;
  onSelect: (id: number) => void;
  onQuickTransition: (id: number, toStatus: DevTodoStatus) => void;
  onQuickCreate?: (initialStatus: string) => void;
}

const SKELETON_COLUMNS = [0, 1, 2, 3, 4];

/** Five-stage Arabic Kanban board for the admin development cycle tracker. */
export function DevTodosBoard({
  items,
  countsByStatus,
  statuses = DEFAULT_DEV_TODO_STATUSES,
  loading = false,
  error = null,
  onSelect,
  onQuickTransition,
  onQuickCreate,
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
              <div className="h-24 rounded-xl bg-white border border-slate-100 animate-pulse" />
              <div className="h-24 rounded-xl bg-white border border-slate-100 animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const stages = statuses.map(toStageMeta);

  return (
    <div className="p-4 bg-white overflow-x-auto">
      <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-flow-col xl:auto-cols-fr gap-3 items-start min-w-0">
        {stages.map((stage) => {
          const statusRow = statuses.find((s) => s.key === stage.key);
          const columnItems = items.filter((item) => item.status === stage.key);
          const count = countsByStatus[stage.key] ?? columnItems.length;
          const canQuickCreate =
            onQuickCreate &&
            (statusRow ? statusRow.isInitial : stage.key === 'draft' || stage.key === 'reported');

          return (
            <section
              key={stage.key}
              data-testid={`stage-column-${stage.label}`}
              aria-label={stage.label}
              className={cn(
                'rounded-2xl border border-t-[3px] p-3 flex flex-col gap-2.5 min-h-[280px]',
                stage.columnClass,
                stage.topBorderClass,
              )}
            >
              <header className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={cn('size-2 rounded-full shrink-0', stage.dotClass)} />
                  <h2 className="text-xs font-bold text-slate-800 truncate">{stage.label}</h2>
                  <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-white border border-slate-200 text-[11px] font-bold text-slate-700 tabular-nums">
                    {count}
                  </span>
                </div>
                {canQuickCreate && (
                  <button
                    type="button"
                    onClick={() => onQuickCreate(stage.key)}
                    aria-label={`إضافة عنصر في ${stage.label}`}
                    className="inline-flex size-6 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-slate-800 transition-colors"
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                  </button>
                )}
              </header>

              {columnItems.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-2 py-8 text-center">
                  <span className="text-xs text-slate-400 font-medium">لا توجد عناصر</span>
                  {canQuickCreate && (
                    <button
                      type="button"
                      onClick={() => onQuickCreate(stage.key)}
                      className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:border-slate-400 hover:bg-white hover:text-slate-900 transition-colors"
                    >
                      <Plus className="size-3" aria-hidden="true" />
                      <span>إضافة</span>
                    </button>
                  )}
                </div>
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {columnItems.map((item) => {
                    const typeMeta = DEV_TODO_TYPE_MAP[item.type];
                    const priorityMeta = DEV_TODO_PRIORITY_MAP[item.priority];
                    const nextStageKey = getTransitionTargets(item.status, statuses)[0];
                    const nextStageMeta = nextStageKey
                      ? resolveStageMeta(nextStageKey, statuses)
                      : null;
                    const isTerminal = statusRow?.isTerminal ?? item.status === 'published';
                    const TypeIcon = item.type === 'bug' ? Bug : Sparkles;
                    const itemCode = `${item.type === 'bug' ? 'BUG' : 'DEV'}-${item.id}`;
                    const priorityBorderClass =
                      item.priority === 'critical'
                        ? 'border-s-[3px] border-s-red-500'
                        : item.priority === 'high'
                          ? 'border-s-[3px] border-s-orange-400'
                          : '';

                    return (
                      <li
                        key={item.id}
                        className={cn(
                          'rounded-xl border border-slate-200/90 bg-white p-3 shadow-2xs hover:shadow-sm hover:border-slate-300 transition-[box-shadow,border-color]',
                          priorityBorderClass,
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => onSelect(item.id)}
                          className="w-full text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-lg space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                                  typeMeta.badgeClass,
                                )}
                              >
                                <TypeIcon className="size-2.5" aria-hidden="true" />
                                <span>{typeMeta.label}</span>
                              </span>
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                                  priorityMeta.badgeClass,
                                )}
                              >
                                <span
                                  className={cn('size-1.5 rounded-full shrink-0', priorityMeta.dotClass)}
                                  aria-hidden="true"
                                />
                                <span>{priorityMeta.label}</span>
                              </span>
                            </div>
                            <span className="font-mono text-[10px] font-medium text-slate-400 shrink-0">
                              {itemCode}
                            </span>
                          </div>

                          <p className="text-xs font-bold text-slate-900 leading-relaxed line-clamp-2">
                            {item.title}
                          </p>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
                            <span>{formatDevTodoDateTime(item.createdAt)}</span>
                            {(item.childBugCount > 0 || item.parentTodoId !== null) && (
                              <span className="inline-flex items-center gap-2">
                                {item.childBugCount > 0 && (
                                  <span className="inline-flex items-center gap-1 text-rose-700 font-medium">
                                    <Bug className="size-3" aria-hidden="true" />
                                    <span>{item.childBugCount} أخطاء</span>
                                  </span>
                                )}
                                {item.parentTodoId !== null && (
                                  <span className="inline-flex items-center gap-1 text-slate-500">
                                    <Link2 className="size-3" aria-hidden="true" />
                                    <span>#{item.parentTodoId}</span>
                                  </span>
                                )}
                              </span>
                            )}
                          </div>
                        </button>

                        {isTerminal ? (
                          <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                            <CheckCircle2 className="size-3.5" aria-hidden="true" />
                            <span>{stage.label}</span>
                          </div>
                        ) : (
                          nextStageMeta && (
                            <div className="mt-2.5 pt-2 border-t border-slate-100">
                              <button
                                type="button"
                                onClick={() => onQuickTransition(item.id, nextStageMeta.key)}
                                className="w-full inline-flex items-center justify-between gap-1 rounded-lg border border-slate-200/80 bg-slate-50/70 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                              >
                                <span>نقل إلى {nextStageMeta.label}</span>
                                <ArrowLeft className="size-3" aria-hidden="true" />
                              </button>
                            </div>
                          )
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
