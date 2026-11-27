'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { todayInAlgiers } from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooSheet } from '@/components/odoo/layout';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { tasksService } from '@/services/tasks.service';
import { CompleteStepModal } from './components/CompleteStepModal';
import { FinishTaskModal } from './components/FinishTaskModal';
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
    <div className="space-y-4">
      <h1 className="sr-only">{task.titleAr}</h1>

      <ControlPanel
        breadcrumbs={[
          { label: 'البرنامج السنوي', href: '/program/year' },
          { label: task.titleAr },
        ]}
        primaryAction={
          task.status === 'PLANNED' || task.status === 'PAUSED'
            ? {
                label: 'بدء المهمة',
                onClick: () => runAction((t) => tasksService.start(t)),
              }
            : inProgress && !permanentLocked
              ? {
                  label: 'إنهاء المهمة',
                  onClick: () => setFinishing(true),
                }
              : task.status === 'DONE'
                ? {
                    label: 'إعادة فتح',
                    onClick: () => setReopenConfirmOpen(true),
                  }
                : undefined
        }
        secondaryActions={
          <div className="flex items-center gap-2">
            <Link
              href={`/program/tasks/${id}/print`}
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-muted transition-colors"
            >
              طباعة
            </Link>
            <Link
              href="/program/year"
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-muted transition-colors"
            >
              العودة للبرنامج
            </Link>
          </div>
        }
      />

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

      <OdooSheet>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-6">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-bold text-foreground">{task.titleAr}</h2>
              {task.isPermanent && (
                <span className="px-2 py-0.5 rounded text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
                  دائمة
                </span>
              )}
              {task.overdue && (
                <span className="px-2 py-0.5 rounded text-xs font-semibold bg-rose-500/10 text-rose-700 border border-rose-500/20">
                  متأخرة
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              الفترة المخططة: {task.plannedStart} ← {task.plannedEnd}
            </p>
            {permanentLocked && (
              <p className="text-xs text-amber-700 mt-1">
                مهمة دائمة: تستمر طوال الموسم الدراسي ولا يمكن إنهاؤها قبل {task.plannedEnd}.
              </p>
            )}
          </div>

          <div className="w-full sm:w-64 space-y-1.5">
            <div className="flex justify-between text-xs font-semibold tabular-nums text-foreground">
              <span>نسبة الإنجاز</span>
              <span>{pct}%</span>
            </div>
            <div
              className="h-2 bg-muted rounded-full overflow-hidden"
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full bg-emerald-500 transition-[width] duration-300 rounded-full"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground text-end">
              {task.progress.done} من {task.progress.total} خطوات مكتملة
            </p>
          </div>
        </div>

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
      </OdooSheet>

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
