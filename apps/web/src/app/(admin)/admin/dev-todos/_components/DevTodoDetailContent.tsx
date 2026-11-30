'use client';

import {
  DEV_TODO_EVENT_TYPES,
  DEV_TODO_PRIORITIES,
  type DevTodoDetailView,
  type DevTodoEventType,
  type DevTodoPriority,
} from '@oriachad/shared';
import {
  AlertCircle,
  AlignRight,
  Bug,
  CheckCircle2,
  ChevronLeft,
  GitBranch,
  History,
  Info,
  Link2,
  Pencil,
  Plus,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { Button } from '@/components/ui/button';
import { useDevTodos } from '@/context/dev-todos-context';
import { cn } from '@/lib/utils';
import { devTodosService } from '@/services/dev-todos.service';
import {
  DEV_TODO_EVENT_LABELS,
  DEV_TODO_PRIORITY_MAP,
  DEV_TODO_TYPE_MAP,
  formatDevTodoDateTime,
  resolveStageMeta,
  toStageMeta,
} from './dev-todo-stages';
import { DevTodoAttachmentsSection } from './DevTodoAttachmentsSection';
import { DevTodoCommentsSection } from './DevTodoCommentsSection';
import { SpawnBugModal } from './SpawnBugModal';

const EVENT_DOT_MAP: Record<DevTodoEventType, string> = {
  created: 'bg-emerald-500',
  status_changed: 'bg-slate-800',
  bug_spawned: 'bg-rose-500',
  comment_added: 'bg-violet-500',
  attachment_added: 'bg-amber-500',
};

/** Fetches and tracks a single dev-todo detail record with cancellation safety. */
export function useDevTodoDetail(
  todoId: number | null,
  enabled: boolean,
  refreshKey = 0,
  onChanged?: () => void,
) {
  const [detail, setDetail] = useState<DevTodoDetailView | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const fetchDetail = useCallback(async (id: number, isCancelled: () => boolean) => {
    setLoading(true);
    setError(null);
    try {
      const res = await devTodosService.getById(id);
      if (!isCancelled()) {
        setDetail(res);
      }
    } catch (err: unknown) {
      if (!isCancelled()) {
        setError(err instanceof Error ? err.message : 'تعذر تحميل تفاصيل العنصر.');
        setDetail(null);
      }
    } finally {
      if (!isCancelled()) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!enabled || todoId === null) {
      setDetail(null);
      setError(null);
      return;
    }
    let cancelled = false;
    void fetchDetail(todoId, () => cancelled);
    return () => {
      cancelled = true;
    };
  }, [enabled, todoId, refreshKey, reloadTick, fetchDetail]);

  const reloadDetail = useCallback(() => {
    if (todoId === null) return;
    setReloadTick((prev) => prev + 1);
    onChanged?.();
  }, [todoId, onChanged]);

  return { detail, setDetail, loading, error, setError, reloadDetail };
}

export interface DevTodoDetailContentProps {
  detail: DevTodoDetailView | null;
  loading: boolean;
  error: string | null;
  confirmDeleteOpen: boolean;
  onConfirmDeleteOpenChange: (open: boolean) => void;
  onDetailUpdated: (updated: DevTodoDetailView) => void;
  onError: (message: string | null) => void;
  onReload: () => void;
  onSelectTodo?: (id: number) => void;
  onEdit?: (todo: DevTodoDetailView) => void;
  onDeleted?: () => void;
}

/** Two-column detail layout matching the Oriachad dev-todo workspace design. */
export function DevTodoDetailContent({
  detail,
  loading,
  error,
  confirmDeleteOpen,
  onConfirmDeleteOpenChange,
  onDetailUpdated,
  onError,
  onReload,
  onSelectTodo,
  onEdit,
  onDeleted,
}: DevTodoDetailContentProps) {
  const { updateTodo, deleteTodo, statuses } = useDevTodos();
  const [spawnBugOpen, setSpawnBugOpen] = useState(false);
  const [updatingPriority, setUpdatingPriority] = useState(false);
  const [eventFilter, setEventFilter] = useState<'all' | DevTodoEventType>('all');

  const handlePriorityChange = async (priority: DevTodoPriority) => {
    if (!detail || detail.priority === priority) return;
    setUpdatingPriority(true);
    onError(null);
    try {
      const updated = await updateTodo(detail.id, { priority });
      onDetailUpdated(updated);
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'تعذر تحديث الأولوية.');
    } finally {
      setUpdatingPriority(false);
    }
  };

  const handleDelete = async () => {
    if (!detail) return;
    onError(null);
    try {
      await deleteTodo(detail.id);
      onConfirmDeleteOpenChange(false);
      onDeleted?.();
    } catch (err: unknown) {
      onConfirmDeleteOpenChange(false);
      onError(err instanceof Error ? err.message : 'تعذر حذف العنصر.');
    }
  };

  const stages = useMemo(() => statuses.map(toStageMeta), [statuses]);
  const currentStageIndex = detail
    ? stages.findIndex((stage) => stage.key === detail.status)
    : -1;
  const canSpawnBug = detail !== null && detail.status !== 'draft';
  const itemCode = detail
    ? `${detail.type === 'bug' ? 'BUG' : 'DEV'}-${String(detail.id).padStart(3, '0')}`
    : '';
  const creatorName =
    detail?.events.find((e) => e.eventType === 'created')?.actorName ?? 'مدير المنصة';

  const filteredEvents = useMemo(() => {
    if (!detail) return [];
    if (eventFilter === 'all') return detail.events;
    return detail.events.filter((ev) => ev.eventType === eventFilter);
  }, [detail, eventFilter]);

  return (
    <>
      {loading && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5" aria-busy="true">
          <p className="sr-only">جاري تحميل التفاصيل…</p>
          <div className="lg:col-span-8 space-y-4">
            <div className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse" />
            <div className="h-32 rounded-2xl bg-white border border-slate-200 animate-pulse" />
            <div className="h-44 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          </div>
          <div className="lg:col-span-4 space-y-4">
            <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
            <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700"
        >
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {!loading && detail && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Primary Workspace Column */}
          <div className="lg:col-span-8 space-y-4">
            {/* Stage Stepper Card */}
            <section
              aria-label="مسار المراحل"
              className="rounded-2xl border border-slate-200/90 bg-white p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <GitBranch className="size-4 text-slate-500" aria-hidden="true" />
                  <h2 className="text-xs font-bold text-slate-800">مسار المراحل</h2>
                </div>
                <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                  المرحلة {currentStageIndex + 1} من {stages.length}
                </span>
              </div>
              <ol className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {stages.map((stage, idx) => {
                  const isCurrent = stage.key === detail.status;
                  const isPassed = currentStageIndex > idx;
                  return (
                    <li
                      key={stage.key}
                      aria-current={isCurrent ? 'step' : undefined}
                      className={cn(
                        'rounded-xl border px-3 py-2.5 text-center text-xs font-semibold transition-colors',
                        isCurrent
                          ? 'border-orange-400 bg-orange-50/40 text-orange-900 shadow-2xs'
                          : isPassed
                            ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800'
                            : 'border-slate-200 bg-slate-50/60 text-slate-400',
                      )}
                    >
                      <div className="flex items-center justify-center gap-1.5">
                        {isPassed ? (
                          <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <span
                            className={cn(
                              'size-1.5 rounded-full shrink-0',
                              isCurrent ? 'bg-orange-500' : 'bg-slate-300',
                            )}
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate">{stage.label}</span>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>

            {/* Description Card */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlignRight className="size-4 text-slate-500" aria-hidden="true" />
                  <h2 className="text-xs font-bold text-slate-800">الوصف والتفاصيل</h2>
                </div>
                {onEdit && (
                  <button
                    type="button"
                    onClick={() => onEdit(detail)}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                  >
                    <Pencil className="size-3.5" aria-hidden="true" />
                    <span>تحرير</span>
                  </button>
                )}
              </div>

              {detail.description?.trim() ? (
                <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {detail.description}
                </p>
              ) : (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/40 px-3.5 py-3 text-xs text-slate-400">
                  <span>لا يوجد وصف مضاف.</span>
                  {onEdit && (
                    <button
                      type="button"
                      onClick={() => onEdit(detail)}
                      className="font-semibold text-primary hover:underline"
                    >
                      إضافة وصف
                    </button>
                  )}
                </div>
              )}

              {detail.parent && (
                <div className="pt-2 border-t border-slate-100 space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-500">مرتبط بالمهمة الأم</span>
                  <button
                    type="button"
                    onClick={() => onSelectTodo?.(detail.parent!.id)}
                    className="group w-full flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/50 p-2.5 text-start hover:border-slate-300 hover:bg-slate-100/60 transition-colors"
                  >
                    <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 min-w-0">
                      <Link2 className="size-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                      <span className="truncate">{detail.parent.title}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 shrink-0">
                      <span
                        className={cn(
                          'rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                          resolveStageMeta(detail.parent.status, statuses).badgeClass,
                        )}
                      >
                        {resolveStageMeta(detail.parent.status, statuses).label}
                      </span>
                      <ChevronLeft
                        className="size-3.5 text-slate-400 group-hover:text-slate-600"
                        aria-hidden="true"
                      />
                    </span>
                  </button>
                </div>
              )}
            </section>

            {/* Child Bugs + Attachments 2-Column Sub-grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
              {/* Child Bugs Card */}
              <section className="rounded-2xl border border-slate-200/90 bg-white p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Bug className="size-4 text-rose-500" aria-hidden="true" />
                    <h3 className="text-xs font-bold text-slate-800">الأخطاء المرتبطة</h3>
                    <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-slate-100 text-[11px] font-bold text-slate-600 tabular-nums">
                      {detail.childBugs.length}
                    </span>
                  </div>
                  {canSpawnBug && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setSpawnBugOpen(true)}
                      className="h-8 gap-1 rounded-xl text-xs text-rose-700 border-rose-200 bg-rose-50/40 hover:bg-rose-50"
                    >
                      <Plus className="size-3.5" aria-hidden="true" />
                      <span>إنشاء خطأ</span>
                    </Button>
                  )}
                </div>

                {detail.childBugs.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/40 px-4 py-6 text-center space-y-1">
                    <p className="text-xs font-semibold text-slate-500">
                      لا توجد أخطاء مرتبطة بهذا العنصر
                    </p>
                    <p className="text-[11px] text-slate-400">
                      يمكنك ربط أي خلل برمجي مكتشف أثناء التطوير
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {detail.childBugs.map((bug) => (
                      <li key={bug.id}>
                        <button
                          type="button"
                          onClick={() => onSelectTodo?.(bug.id)}
                          className="group w-full flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/40 p-2.5 text-start hover:border-slate-300 hover:bg-slate-50 transition-colors"
                        >
                          <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 min-w-0">
                            <Bug className="size-3.5 text-rose-600 shrink-0" aria-hidden="true" />
                            <span className="truncate">{bug.title}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 shrink-0">
                            <span
                              className={cn(
                                'rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                                resolveStageMeta(bug.status, statuses).badgeClass,
                              )}
                            >
                              {resolveStageMeta(bug.status, statuses).label}
                            </span>
                            <ChevronLeft
                              className="size-3.5 text-slate-400 group-hover:text-slate-600"
                              aria-hidden="true"
                            />
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Attachments Card */}
              <DevTodoAttachmentsSection
                todoId={detail.id}
                attachments={detail.attachments}
                onUpdated={(updated) => {
                  onError(null);
                  onDetailUpdated(updated);
                }}
                onError={onError}
              />
            </div>

            {/* Discussion Comments Card */}
            <DevTodoCommentsSection
              todoId={detail.id}
              comments={detail.comments}
              onUpdated={(updated) => {
                onError(null);
                onDetailUpdated(updated);
              }}
              onError={onError}
            />
          </div>

          {/* Sidebar Column */}
          <aside className="lg:col-span-4 space-y-4">
            {/* Properties Card */}
            <section
              aria-label="خصائص العنصر"
              className="rounded-2xl border border-slate-200/90 bg-white p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Info className="size-4 text-slate-500" aria-hidden="true" />
                  <h2 className="text-xs font-bold text-slate-800">خصائص العنصر</h2>
                </div>
                <span className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
                  {itemCode}
                </span>
              </div>

              <dl className="divide-y divide-slate-100 text-xs">
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <dt className="text-slate-500">المرحلة الحالية</dt>
                  <dd>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                        resolveStageMeta(detail.status, statuses).badgeClass,
                      )}
                    >
                      <span
                        className={cn(
                          'size-1.5 rounded-full',
                          resolveStageMeta(detail.status, statuses).dotClass,
                        )}
                        aria-hidden="true"
                      />
                      <span>{resolveStageMeta(detail.status, statuses).label}</span>
                    </span>
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-2 py-2.5">
                  <dt className="text-slate-500">النوع</dt>
                  <dd>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                        DEV_TODO_TYPE_MAP[detail.type].badgeClass,
                      )}
                    >
                      {detail.type === 'bug' ? (
                        <Bug className="size-3" aria-hidden="true" />
                      ) : (
                        <Sparkles className="size-3" aria-hidden="true" />
                      )}
                      <span>{DEV_TODO_TYPE_MAP[detail.type].label}</span>
                    </span>
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-2 py-2.5">
                  <dt className="text-slate-500">الأولوية</dt>
                  <dd>
                    <select
                      aria-label="الأولوية"
                      disabled={updatingPriority}
                      value={detail.priority}
                      onChange={(e) => void handlePriorityChange(e.target.value as DevTodoPriority)}
                      className={cn(
                        'h-7 rounded-full border px-2.5 text-[11px] font-semibold focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer disabled:opacity-60',
                        DEV_TODO_PRIORITY_MAP[detail.priority].badgeClass,
                      )}
                    >
                      {DEV_TODO_PRIORITIES.map((priority) => (
                        <option key={priority} value={priority} className="bg-white text-slate-900">
                          {DEV_TODO_PRIORITY_MAP[priority].label}
                        </option>
                      ))}
                    </select>
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-2 py-2.5">
                  <dt className="text-slate-500">أُنشئ بواسطة</dt>
                  <dd className="font-semibold text-slate-800">{creatorName}</dd>
                </div>

                <div className="flex items-center justify-between gap-2 py-2.5">
                  <dt className="text-slate-500">تاريخ الإنشاء</dt>
                  <dd className="font-semibold text-slate-800 tabular-nums">
                    {formatDevTodoDateTime(detail.createdAt)}
                  </dd>
                </div>

                {detail.reportedAt && (
                  <div className="flex items-center justify-between gap-2 py-2.5">
                    <dt className="text-slate-500">تاريخ الإبلاغ</dt>
                    <dd className="font-semibold text-slate-800 tabular-nums">
                      {formatDevTodoDateTime(detail.reportedAt)}
                    </dd>
                  </div>
                )}

                {detail.publishedAt && (
                  <div className="flex items-center justify-between gap-2 py-2.5">
                    <dt className="text-slate-500">تاريخ النشر</dt>
                    <dd className="font-semibold text-slate-800 tabular-nums">
                      {formatDevTodoDateTime(detail.publishedAt)}
                    </dd>
                  </div>
                )}
              </dl>
            </section>

            {/* Event Timeline Card */}
            <section
              aria-label="سجل الأحداث"
              className="rounded-2xl border border-slate-200/90 bg-white p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <History className="size-4 text-slate-500" aria-hidden="true" />
                  <h2 className="text-xs font-bold text-slate-800">سجل الأحداث</h2>
                  <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-slate-100 text-[11px] font-bold text-slate-600 tabular-nums">
                    {detail.events.length}
                  </span>
                </div>

                <select
                  aria-label="تصفية سجل الأحداث"
                  value={eventFilter}
                  onChange={(e) => setEventFilter(e.target.value as 'all' | DevTodoEventType)}
                  className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  <option value="all">الكل</option>
                  {DEV_TODO_EVENT_TYPES.map((eventType) => (
                    <option key={eventType} value={eventType}>
                      {DEV_TODO_EVENT_LABELS[eventType]}
                    </option>
                  ))}
                </select>
              </div>

              {filteredEvents.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/40 px-3.5 py-4 text-center text-xs text-slate-400">
                  لا توجد أحداث مطابقة.
                </p>
              ) : (
                <ol className="relative space-y-2.5 before:absolute before:inset-y-3 before:start-[7px] before:w-px before:bg-slate-200">
                  {filteredEvents.map((event) => {
                    const dotClass = EVENT_DOT_MAP[event.eventType] ?? 'bg-slate-400';
                    return (
                      <li key={event.id} className="relative ps-5">
                        <span
                          className={cn(
                            'absolute start-1 top-3.5 size-2 rounded-full ring-2 ring-white',
                            dotClass,
                          )}
                          aria-hidden="true"
                        />
                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-2.5 space-y-1 text-xs">
                          <div className="flex flex-wrap items-center gap-1 font-semibold text-slate-800">
                            <span>{DEV_TODO_EVENT_LABELS[event.eventType]}</span>
                            {event.fromStatus && event.toStatus && (
                              <span className="text-slate-600 font-normal">
                                ({resolveStageMeta(event.fromStatus, statuses).label} ←{' '}
                                {resolveStageMeta(event.toStatus, statuses).label})
                              </span>
                            )}
                            {event.relatedTodoTitle && (
                              <span className="text-rose-700 font-medium">
                                : {event.relatedTodoTitle}
                              </span>
                            )}
                          </div>
                          {event.note && (
                            <p className="text-[11px] text-slate-600 bg-white border border-slate-100 rounded-lg px-2 py-1">
                              {event.note}
                            </p>
                          )}
                          <p className="text-[10px] text-slate-400 flex items-center justify-between gap-2">
                            <span>{event.actorName ?? ''}</span>
                            <span className="tabular-nums">
                              {formatDevTodoDateTime(event.createdAt)}
                            </span>
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          </aside>
        </div>
      )}

      <SpawnBugModal
        open={spawnBugOpen}
        onClose={() => setSpawnBugOpen(false)}
        parentTodo={detail ? { id: detail.id, title: detail.title } : null}
        onSuccess={onReload}
      />

      <OdooConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={onConfirmDeleteOpenChange}
        variant="danger"
        title="حذف عنصر التطوير"
        description={detail ? `هل أنت متأكد من حذف "${detail.title}"؟` : ''}
        confirmLabel="حذف"
        onConfirm={handleDelete}
      />
    </>
  );
}
