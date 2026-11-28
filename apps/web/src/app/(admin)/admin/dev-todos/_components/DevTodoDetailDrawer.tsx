'use client';

import {
  DEV_TODO_TRANSITIONS,
  type DevTodoDetailView,
  type DevTodoStatus,
} from '@oriachad/shared';
import {
  AlertCircle,
  Bug,
  CheckCircle2,
  Clock,
  Link2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useDevTodos } from '@/context/dev-todos-context';
import { cn } from '@/lib/utils';
import { devTodosService } from '@/services/dev-todos.service';
import {
  DEV_TODO_EVENT_LABELS,
  DEV_TODO_PRIORITY_MAP,
  DEV_TODO_STAGE_MAP,
  DEV_TODO_STAGES,
  DEV_TODO_TYPE_MAP,
  formatDevTodoDateTime,
} from './dev-todo-stages';
import { SpawnBugModal } from './SpawnBugModal';

export interface DevTodoDetailDrawerProps {
  open: boolean;
  todoId: number | null;
  refreshKey?: number;
  onClose: () => void;
  onSelectTodo?: (id: number) => void;
  onEdit?: (todo: DevTodoDetailView) => void;
  onChanged?: () => void;
}

/** Self-contained detail drawer fetching full item details, stage transitions, bugs, and timeline. */
export function DevTodoDetailDrawer({
  open,
  todoId,
  refreshKey = 0,
  onClose,
  onSelectTodo,
  onEdit,
  onChanged,
}: DevTodoDetailDrawerProps) {
  const { transitionTodo, deleteTodo } = useDevTodos();
  const [detail, setDetail] = useState<DevTodoDetailView | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [transitionNote, setTransitionNote] = useState('');
  const [transitioning, setTransitioning] = useState(false);
  const [spawnBugOpen, setSpawnBugOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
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
    if (!open || todoId === null) {
      setDetail(null);
      setError(null);
      setTransitionNote('');
      return;
    }
    let cancelled = false;
    void fetchDetail(todoId, () => cancelled);
    return () => {
      cancelled = true;
    };
  }, [open, todoId, refreshKey, reloadTick, fetchDetail]);

  const reloadDetail = () => {
    if (todoId === null) return;
    setReloadTick((prev) => prev + 1);
    onChanged?.();
  };

  const handleTransition = async (toStatus: DevTodoStatus) => {
    if (!detail) return;
    setTransitioning(true);
    setError(null);
    try {
      const updated = await transitionTodo(detail.id, {
        toStatus,
        note: transitionNote.trim() || null,
      });
      setDetail(updated);
      setTransitionNote('');
      onChanged?.();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر تغيير المرحلة.');
    } finally {
      setTransitioning(false);
    }
  };

  const handleDelete = async () => {
    if (!detail) return;
    setError(null);
    try {
      await deleteTodo(detail.id);
      setConfirmDeleteOpen(false);
      onClose();
      onChanged?.();
    } catch (err: unknown) {
      setConfirmDeleteOpen(false);
      setError(err instanceof Error ? err.message : 'تعذر حذف العنصر.');
    }
  };

  const currentStageIndex = detail
    ? DEV_TODO_STAGES.findIndex((stage) => stage.key === detail.status)
    : -1;
  const legalTargets = detail ? DEV_TODO_TRANSITIONS[detail.status] : [];
  const canSpawnBug = detail !== null && detail.status !== 'draft';

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) onClose();
        }}
      >
        <DialogContent side="start" className="w-full max-w-xl p-6">
          <div dir="rtl" className="space-y-6 pt-2">
            <DialogHeader className="pe-8">
              <DialogTitle>{detail ? detail.title : 'تفاصيل عنصر التطوير'}</DialogTitle>
              <DialogDescription>
                {detail
                  ? `${DEV_TODO_TYPE_MAP[detail.type].label} • ${DEV_TODO_STAGE_MAP[detail.status].label}`
                  : 'عرض المراحل والأخطاء المرتبطة وسجل الأحداث'}
              </DialogDescription>
            </DialogHeader>

            {loading && (
              <div className="space-y-3 py-4" aria-busy="true">
                <p className="text-xs text-slate-500">جاري تحميل التفاصيل…</p>
                <div className="h-10 rounded-xl bg-slate-100 animate-pulse" />
                <div className="h-24 rounded-xl bg-slate-100 animate-pulse" />
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700"
              >
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {!loading && detail && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        'rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                        DEV_TODO_TYPE_MAP[detail.type].badgeClass,
                      )}
                    >
                      {DEV_TODO_TYPE_MAP[detail.type].label}
                    </span>
                    <span
                      className={cn(
                        'rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                        DEV_TODO_STAGE_MAP[detail.status].badgeClass,
                      )}
                    >
                      {DEV_TODO_STAGE_MAP[detail.status].label}
                    </span>
                    <span
                      className={cn(
                        'rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                        DEV_TODO_PRIORITY_MAP[detail.priority].badgeClass,
                      )}
                    >
                      {DEV_TODO_PRIORITY_MAP[detail.priority].label}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {onEdit && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onEdit(detail)}
                        className="gap-1"
                      >
                        <Pencil className="size-3.5" aria-hidden="true" />
                        <span>تعديل</span>
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setConfirmDeleteOpen(true)}
                      className="gap-1 text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      <span>حذف</span>
                    </Button>
                  </div>
                </div>

                {/* Stage Stepper */}
                <section aria-label="مسار المراحل" className="space-y-2">
                  <h3 className="text-xs font-bold text-slate-700">مسار المراحل</h3>
                  <ol className="grid grid-cols-5 gap-1.5">
                    {DEV_TODO_STAGES.map((stage, idx) => {
                      const isCurrent = stage.key === detail.status;
                      const isPassed = currentStageIndex > idx;
                      return (
                        <li
                          key={stage.key}
                          className={cn(
                            'rounded-lg border px-2 py-1.5 text-center text-[11px] font-semibold transition-colors',
                            isCurrent
                              ? 'border-primary bg-primary/10 text-primary'
                              : isPassed
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-slate-200 bg-slate-50 text-slate-400',
                          )}
                        >
                          <div className="flex items-center justify-center gap-1">
                            {isPassed && <CheckCircle2 className="size-3" aria-hidden="true" />}
                            <span>{stage.label}</span>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </section>

                {/* Legal Transitions */}
                {legalTargets.length > 0 && (
                  <section aria-label="تغيير المرحلة" className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
                    <label
                      htmlFor="transition-note"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      ملاحظة الانتقال (اختياري)
                    </label>
                    <input
                      id="transition-note"
                      type="text"
                      value={transitionNote}
                      onChange={(e) => setTransitionNote(e.target.value)}
                      placeholder="سبب التغيير أو ملاحظة للفريق…"
                      className="w-full h-9 rounded-lg border border-input bg-white px-3 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      {legalTargets.map((target) => (
                        <Button
                          key={target}
                          type="button"
                          size="sm"
                          variant={target === legalTargets[0] ? 'default' : 'outline'}
                          disabled={transitioning}
                          onClick={() => void handleTransition(target)}
                        >
                          نقل إلى {DEV_TODO_STAGE_MAP[target].label}
                        </Button>
                      ))}
                    </div>
                  </section>
                )}

                {/* Description */}
                <section className="space-y-1.5">
                  <h3 className="text-xs font-bold text-slate-700">الوصف</h3>
                  <p className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {detail.description?.trim() || 'لا يوجد وصف مضاف.'}
                  </p>
                </section>

                {/* Parent Link */}
                {detail.parent && (
                  <section className="space-y-1.5">
                    <h3 className="text-xs font-bold text-slate-700">مرتبط بالمهمة الأم</h3>
                    <button
                      type="button"
                      onClick={() => onSelectTodo?.(detail.parent!.id)}
                      className="w-full flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 text-start hover:bg-slate-50 transition-colors"
                    >
                      <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800">
                        <Link2 className="size-3.5 text-slate-400" aria-hidden="true" />
                        <span>{detail.parent.title}</span>
                      </span>
                      <span
                        className={cn(
                          'rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                          DEV_TODO_STAGE_MAP[detail.parent.status].badgeClass,
                        )}
                      >
                        {DEV_TODO_STAGE_MAP[detail.parent.status].label}
                      </span>
                    </button>
                  </section>
                )}

                {/* Child Bugs */}
                <section className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-slate-700">
                      الأخطاء المرتبطة ({detail.childBugs.length})
                    </h3>
                    {canSpawnBug && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setSpawnBugOpen(true)}
                        className="gap-1 text-rose-700 border-rose-200 hover:bg-rose-50"
                      >
                        <Plus className="size-3.5" aria-hidden="true" />
                        <span>إنشاء خطأ (Bug)</span>
                      </Button>
                    )}
                  </div>

                  {detail.childBugs.length === 0 ? (
                    <p className="text-xs text-slate-400">لا توجد أخطاء مرتبطة بهذا العنصر.</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {detail.childBugs.map((bug) => (
                        <li key={bug.id}>
                          <button
                            type="button"
                            onClick={() => onSelectTodo?.(bug.id)}
                            className="w-full flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-start hover:bg-slate-50 transition-colors"
                          >
                            <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 min-w-0">
                              <Bug className="size-3.5 text-rose-600 shrink-0" aria-hidden="true" />
                              <span className="truncate">{bug.title}</span>
                            </span>
                            <span
                              className={cn(
                                'rounded-full border px-2 py-0.5 text-[10px] font-semibold shrink-0',
                                DEV_TODO_STAGE_MAP[bug.status].badgeClass,
                              )}
                            >
                              {DEV_TODO_STAGE_MAP[bug.status].label}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {/* Event Timeline */}
                <section className="space-y-2">
                  <h3 className="text-xs font-bold text-slate-700">سجل الأحداث</h3>
                  {detail.events.length === 0 ? (
                    <p className="text-xs text-slate-400">لا توجد أحداث مسجلة بعد.</p>
                  ) : (
                    <ol className="space-y-2 border-s-2 border-slate-200 ps-3">
                      {detail.events.map((event) => (
                        <li key={event.id} className="space-y-0.5 text-xs">
                          <div className="flex flex-wrap items-center gap-1.5 font-semibold text-slate-800">
                            <Clock className="size-3 text-slate-400" aria-hidden="true" />
                            <span>{DEV_TODO_EVENT_LABELS[event.eventType]}</span>
                            {event.fromStatus && event.toStatus && (
                              <span className="text-slate-500 font-normal">
                                ({DEV_TODO_STAGE_MAP[event.fromStatus].label} ←{' '}
                                {DEV_TODO_STAGE_MAP[event.toStatus].label})
                              </span>
                            )}
                            {event.relatedTodoTitle && (
                              <span className="text-rose-700 font-medium">
                                : {event.relatedTodoTitle}
                              </span>
                            )}
                          </div>
                          {event.note && (
                            <p className="text-slate-600 bg-slate-50 rounded-lg px-2.5 py-1.5">
                              {event.note}
                            </p>
                          )}
                          <p className="text-[11px] text-slate-400">
                            {event.actorName ? `${event.actorName} • ` : ''}
                            {formatDevTodoDateTime(event.createdAt)}
                          </p>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <SpawnBugModal
        open={spawnBugOpen}
        onClose={() => setSpawnBugOpen(false)}
        parentTodo={detail ? { id: detail.id, title: detail.title } : null}
        onSuccess={() => {
          reloadDetail();
        }}
      />

      <OdooConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        variant="danger"
        title="حذف عنصر التطوير"
        description={detail ? `هل أنت متأكد من حذف "${detail.title}"؟` : ''}
        confirmLabel="حذف"
        onConfirm={handleDelete}
      />
    </>
  );
}
