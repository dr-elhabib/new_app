'use client';

import { useState } from 'react';
import Link from 'next/link';
import { studioUrl } from '@/lib/studio-url';
import { useParams } from 'next/navigation';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Play,
  Printer,
  RotateCcw,
} from 'lucide-react';
import { todayInAlgiers } from '@oriachad/shared';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { formatDateRangeAr } from '@/lib/dashboard-format';
import { tasksService } from '@/services/tasks.service';
import { CompleteStepModal } from './components/CompleteStepModal';
import { EditTaskDatesModal } from './components/EditTaskDatesModal';
import { FinishTaskModal } from './components/FinishTaskModal';
import { TaskInfoSidebar } from './components/TaskInfoSidebar';
import { TaskStepsList } from './components/TaskStepsList';
import { useTaskDetail } from './components/useTaskDetail';

export default function TaskPage() {
  const { id } = useParams<{ id: string }>();
  const taskId = Number(id);
  const { task, setTask, loading, error, msg, setMsg, clearMsg, reload, runAction } =
    useTaskDetail(taskId);
  const [doneFor, setDoneFor] = useState<number | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [reopenConfirmOpen, setReopenConfirmOpen] = useState(false);
  const [undoPosition, setUndoPosition] = useState<number | null>(null);
  const [editingDates, setEditingDates] = useState(false);

  if (loading && !task) {
    return (
      <div className="p-12 text-center text-sm text-muted-foreground">جاري التحميل…</div>
    );
  }

  if (error && !task) {
    return (
      <div role="alert" className="p-12 text-center text-sm text-destructive space-y-3">
        <p>{error}</p>
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => void reload()}
            className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
          >
            إعادة المحاولة
          </button>
          <Link
            href="/program/year"
            className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
          >
            العودة للبرنامج
          </Link>
        </div>
      </div>
    );
  }

  if (!task) return null;

  const pct = task.progress.total
    ? Math.round((task.progress.done / task.progress.total) * 100)
    : 0;
  const inProgress = task.status === 'IN_PROGRESS';
  const permanentLocked = Boolean(task.isPermanent && todayInAlgiers() < task.plannedEnd);
  const stepToComplete =
    doneFor !== null ? (task.steps.find((s) => s.position === doneFor) ?? null) : null;

  return (
    <div className="space-y-5">
      <h1 className="sr-only">{task.titleAr}</h1>

      {/* Top Header Bar */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <nav
            aria-label="مسار التنقل"
            className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"
          >
            <Link href="/program/year" className="hover:text-foreground transition-colors">
              البرنامج السنوي
            </Link>
            <ChevronLeft className="size-3 text-slate-400" aria-hidden="true" />
            <span className="font-semibold text-foreground">{task.titleAr}</span>
          </nav>
          <Link
            href="/program/year"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowRight className="size-3.5" aria-hidden="true" />
            <span>العودة للبرنامج السنوي</span>
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={studioUrl('task-report', `/tasks/${id}`, 'تقرير إنجاز مهمة', `/program/tasks/${id}`)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-input bg-card px-3.5 text-xs font-medium text-foreground hover:bg-muted transition-colors shadow-xs"
          >
            <Printer className="size-3.5 text-muted-foreground" aria-hidden="true" />
            <span>طباعة</span>
          </Link>

          {(task.status === 'PLANNED' || task.status === 'PAUSED') && (
            <button
              type="button"
              onClick={() => void runAction((t) => tasksService.start(t))}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs"
            >
              <Play className="size-3.5" aria-hidden="true" />
              <span>بدء المهمة</span>
            </button>
          )}

          {inProgress && !permanentLocked && (
            <button
              type="button"
              onClick={() => setFinishing(true)}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-input bg-card px-4 text-xs font-semibold text-foreground hover:bg-muted transition-colors shadow-xs"
            >
              <CheckCircle2 className="size-3.5 text-emerald-600" aria-hidden="true" />
              <span>إنهاء المهمة</span>
            </button>
          )}

          {task.status === 'DONE' && (
            <button
              type="button"
              onClick={() => setReopenConfirmOpen(true)}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-input bg-card px-4 text-xs font-semibold text-foreground hover:bg-muted transition-colors shadow-xs"
            >
              <RotateCcw className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span>إعادة فتح</span>
            </button>
          )}
        </div>
      </header>

      {msg && (
        <div
          role="alert"
          className={`p-4 rounded-xl text-sm border flex items-center justify-between ${
            msg.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-800'
              : 'bg-destructive/10 border-destructive/20 text-destructive'
          }`}
        >
          <span>{msg.text}</span>
          <button type="button" onClick={clearMsg} aria-label="إغلاق التنبيه" className="font-bold">
            ×
          </button>
        </div>
      )}

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5 items-start">
        {/* Right Column (Main): Summary Card + Steps Card */}
        <div className="space-y-5 min-w-0">
          <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {task.cardCode && (
                    <span className="inline-flex items-center rounded-md border border-border bg-muted/50 px-2 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground">
                      {task.cardCode}
                    </span>
                  )}
                  {task.overdue && (
                    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-rose-500/10 text-rose-700 border border-rose-500/20">
                      <span className="size-1.5 rounded-full bg-rose-500" aria-hidden="true" />
                      <span>متأخرة</span>
                    </span>
                  )}
                  {task.isPermanent && (
                    <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20">
                      دائمة
                    </span>
                  )}
                  {task.status === 'DONE' && (
                    <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 border border-emerald-500/20">
                      منجزة
                    </span>
                  )}
                </div>

                <h2 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
                  {task.titleAr}
                </h2>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="size-3.5" aria-hidden="true" />
                    <span>
                      الفترة المخططة: {formatDateRangeAr(task.plannedStart, task.plannedEnd)}
                    </span>
                  </span>
                  {task.overdue && (
                    <span className="inline-flex items-center gap-1 text-rose-600 font-medium">
                      <Clock className="size-3.5" aria-hidden="true" />
                      <span>متأخرة عن الموعد المخطط</span>
                    </span>
                  )}
                </div>

                {permanentLocked && (
                  <p className="text-xs text-amber-700">
                    مهمة دائمة: تستمر طوال الموسم الدراسي ولا يمكن إنهاؤها قبل {task.plannedEnd}.
                  </p>
                )}
              </div>

              <div className="sm:text-end shrink-0">
                <div className="text-2xl sm:text-3xl font-bold tabular-nums text-foreground">
                  {pct}%
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {task.progress.done} من {task.progress.total} خطوات مكتملة
                </p>
              </div>
            </div>

            {/* Segmented Step Progress Bar */}
            <div
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="نسبة إنجاز المهمة"
            >
              {task.steps.length > 0 ? (
                <div className="flex items-center gap-1.5 h-2">
                  {task.steps.map((s) => (
                    <div
                      key={s.position}
                      className={`h-full flex-1 rounded-full transition-colors duration-300 ${
                        s.done ? 'bg-emerald-500' : 'bg-muted'
                      }`}
                    />
                  ))}
                </div>
              ) : (
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-[width] duration-300 rounded-full"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              )}
            </div>
          </section>

          <TaskStepsList
            steps={task.steps}
            isPlanned={task.status === 'PLANNED'}
            inProgress={inProgress}
            onCompleteStep={(position) => setDoneFor(position)}
            onUndoStep={(position) => setUndoPosition(position)}
            onTrackDownload={(position) =>
              void runAction((t) => tasksService.trackDownload(t, position))
            }
            onConfirmSuggested={(position) =>
              void runAction((t) =>
                tasksService.completeStep(t, position, { doneOn: todayInAlgiers() }),
              )
            }
          />
        </div>

        {/* Left Column (Sidebar): Task Info Card */}
        <TaskInfoSidebar task={task} onEditDates={() => setEditingDates(true)} />
      </div>

      <CompleteStepModal
        open={doneFor !== null}
        onClose={() => setDoneFor(null)}
        taskId={taskId}
        step={stepToComplete}
        onSuccess={setTask}
      />

      <FinishTaskModal
        open={finishing}
        onClose={() => setFinishing(false)}
        taskId={taskId}
        hasSteps={task.steps.length > 0}
        onSuccess={(updated) => {
          setTask(updated);
          setMsg({ type: 'ok', text: 'أُنهيت المهمة بنجاح.' });
        }}
      />

      <EditTaskDatesModal
        open={editingDates}
        onClose={() => setEditingDates(false)}
        task={task}
        onSuccess={reload}
      />

      <OdooConfirmDialog
        open={reopenConfirmOpen}
        onOpenChange={setReopenConfirmOpen}
        variant="warning"
        title="إعادة فتح المهمة"
        description="هل أنت متأكد من رغبتك في إعادة فتح هذه المهمة؟"
        confirmLabel="تأكيد إعادة الفتح"
        onConfirm={async () => {
          await runAction((t) => tasksService.reopen(t));
        }}
      />

      <OdooConfirmDialog
        open={undoPosition !== null}
        onOpenChange={(open) => !open && setUndoPosition(null)}
        variant="warning"
        title="التراجع عن إتمام الخطوة"
        description="هل أنت متأكد من التراجع عن إتمام هذه الخطوة؟"
        confirmLabel="تأكيد التراجع"
        onConfirm={async () => {
          if (undoPosition !== null) {
            await runAction((t) => tasksService.undoStep(t, undoPosition));
          }
        }}
      />
    </div>
  );
}
