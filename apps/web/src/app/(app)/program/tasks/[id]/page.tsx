'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  type CardStepKind,
  FileKind,
  parseStepTarget,
  type TaskStepView,
  type TaskView,
  todayInAlgiers,
} from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooSheet } from '@/components/odoo/layout';
import { filesService } from '@/services/files.service';
import { tasksService } from '@/services/tasks.service';

const ANALYSIS_ROUTES: Record<string, string> = {
  PAST_SCHOOLING: '/analyses/past-schooling',
};

/** Where a step's action leads, or null when the step is done by hand only. */
function stepLink(step: TaskStepView): { href: string; label: string } | null {
  const t = parseStepTarget(step.kind as CardStepKind, step.target);
  if (!t) return null;
  if (t.kind === 'SCREEN_LINK') return { href: t.route, label: 'فتح الشاشة' };
  if (t.kind === 'OPEN_ANALYSIS') {
    const base = ANALYSIS_ROUTES[t.analysis] ?? '/soon';
    return { href: t.term ? `${base}?term=${t.term}` : base, label: 'فتح التحليل' };
  }
  if (t.kind === 'DOWNLOAD' && t.text) return { href: t.text, label: 'تحميل' };
  return null;
}

export default function TaskPage() {
  const { id } = useParams<{ id: string }>();
  const [task, setTask] = useState<TaskView | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [doneFor, setDoneFor] = useState<number | null>(null);
  const [doneOn, setDoneOn] = useState(todayInAlgiers());
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [feedback, setFeedback] = useState('');

  const taskId = Number(id);

  /** Run one task operation, keep the returned task, and report failures in the banner. */
  const call = useCallback(
    async (op: (taskId: number) => Promise<TaskView>) => {
      try {
        setTask(await op(taskId));
        return true;
      } catch (e: unknown) {
        setMsg({ type: 'err', text: e instanceof Error ? e.message : 'تعذّر تنفيذ العملية.' });
        return false;
      }
    },
    [taskId],
  );

  useEffect(() => {
    void call((t) => tasksService.get(t));
  }, [call]);

  const submitStep = async (e: React.FormEvent) => {
    e.preventDefault();
    if (doneFor === null) return;
    let attachmentFileId: number | null = null;
    if (file) {
      try {
        attachmentFileId = (await filesService.upload(file, FileKind.ATTACHMENT)).id;
      } catch (err: unknown) {
        setMsg({ type: 'err', text: err instanceof Error ? err.message : 'فشل رفع المرفق.' });
        return;
      }
    }
    const position = doneFor;
    if (
      await call((t) =>
        tasksService.completeStep(t, position, { doneOn, note: note || null, attachmentFileId }),
      )
    ) {
      setDoneFor(null);
      setNote('');
      setFile(null);
    }
  };

  const finish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await call((t) => tasksService.complete(t, { doneOn, feedback: feedback || null }))) {
      setFinishing(false);
      setMsg({ type: 'ok', text: 'أُنهيت المهمة بنجاح.' });
    }
  };

  if (!task) {
    return (
      <div className="p-12 text-center text-sm text-muted-foreground">
        {msg?.text ?? 'جاري التحميل…'}
      </div>
    );
  }

  const pct = task.progress.total
    ? Math.round((task.progress.done / task.progress.total) * 100)
    : 0;
  const inProgress = task.status === 'IN_PROGRESS';

  const stepToComplete = doneFor !== null ? task.steps.find((s) => s.position === doneFor) : null;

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
                onClick: () => call((t) => tasksService.start(t)),
              }
            : inProgress
              ? {
                  label: 'إنهاء المهمة',
                  onClick: () => setFinishing(true),
                }
              : task.status === 'DONE'
                ? {
                    label: 'إعادة فتح',
                    onClick: () => call((t) => tasksService.reopen(t)),
                  }
                : undefined
        }
        secondaryActions={
          <Link
            href="/program/year"
            className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-muted transition-colors"
          >
            العودة للبرنامج
          </Link>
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
          <button type="button" onClick={() => setMsg(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      {/* Main Sheet Container */}
      <OdooSheet>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-6">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-bold text-foreground">{task.titleAr}</h2>
              {task.overdue && (
                <span className="px-2 py-0.5 rounded text-xs font-semibold bg-rose-500/10 text-rose-700 border border-rose-500/20">
                  متأخرة
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              الفترة المخططة: {task.plannedStart} ← {task.plannedEnd}
            </p>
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

        {/* Task Steps */}
        <div className="space-y-3 pt-6">
          <h3 className="text-sm font-bold text-foreground">خطوات المهمة</h3>

          {task.status === 'PLANNED' ? (
            <p className="p-8 text-center text-xs text-muted-foreground border border-dashed rounded-xl">
              اضغط «بدء المهمة» في الشريط العلوي لتثبيت خطواتها والبدء في تنفيذها وتأكيد إنجازها.
            </p>
          ) : (
            <ol className="space-y-2.5">
              {task.steps.map((step) => {
                const link = stepLink(step);
                return (
                  <li
                    key={step.position}
                    className="p-4 border border-border rounded-xl bg-muted/20 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span aria-hidden className="text-sm">
                          {step.done ? '✅' : step.blocked ? '🔒' : '⬜'}
                        </span>
                        <span
                          className={`text-xs font-medium ${
                            step.done ? 'line-through text-muted-foreground' : 'text-foreground'
                          }`}
                        >
                          {step.position}. {step.titleAr}
                        </span>
                        {step.blocked && (
                          <span className="text-[11px] text-muted-foreground bg-muted px-2 py-0.5 rounded">
                            مقفلة حتى إنجاز ما قبلها
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {link && (
                          <Link
                            href={link.href}
                            className="inline-flex h-7 items-center justify-center rounded-md border border-input bg-card px-2.5 text-xs font-medium hover:bg-muted transition-colors"
                          >
                            {link.label}
                          </Link>
                        )}
                        {step.kind === 'CHECK' ? (
                          <span className="text-xs text-muted-foreground">
                            {step.done ? '✓ تحقق تلقائي' : 'يُتحقق تلقائيًا'}
                          </span>
                        ) : step.done ? (
                          inProgress && (
                            <button
                              type="button"
                              onClick={() => call((t) => tasksService.undoStep(t, step.position))}
                              className="inline-flex h-7 items-center justify-center rounded-md border border-input bg-card px-2.5 text-xs font-medium hover:bg-muted transition-colors text-muted-foreground"
                            >
                              تراجع
                            </button>
                          )
                        ) : (
                          inProgress &&
                          !step.blocked && (
                            <button
                              type="button"
                              onClick={() => setDoneFor(step.position)}
                              className="inline-flex h-7 items-center justify-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs"
                            >
                              تأكيد الإنجاز
                            </button>
                          )
                        )}
                      </div>
                    </div>
                    {step.done && (step.doneOn || step.note) && (
                      <p className="text-[11px] text-muted-foreground pt-1 border-t border-border">
                        أُنجزت بتاريخ: {step.doneOn} {step.note && `— ${step.note}`}{' '}
                        {step.attachmentFileId && '· (مرفق متوفر)'}
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </OdooSheet>

      {/* Complete Step Modal */}
      {doneFor !== null && stepToComplete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <h2 className="text-lg font-bold text-foreground">
                تأكيد إنجاز الخطوة #{stepToComplete.position}
              </h2>
              <button
                type="button"
                onClick={() => setDoneFor(null)}
                className="text-muted-foreground hover:text-foreground text-lg px-2 py-1 rounded-md hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            <form onSubmit={submitStep} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
                <p className="text-xs font-medium text-foreground">
                  {stepToComplete.titleAr}
                </p>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-foreground">
                    تاريخ الإنجاز
                  </label>
                  <input
                    type="date"
                    required
                    value={doneOn}
                    onChange={(e) => setDoneOn(e.target.value)}
                    className="block w-full rounded-md border border-input bg-background p-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-foreground">
                    ملاحظة توضيحية (اختياري)
                  </label>
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={3}
                    placeholder="ملاحظات حول تنفيذ هذه الخطوة..."
                    className="block w-full rounded-md border border-input bg-background p-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-foreground">
                    مرفق أو وثيقة إثبات (اختياري)
                  </label>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.xlsx"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    className="block w-full text-xs text-muted-foreground file:mr-2 file:py-1.5 file:px-3 file:rounded-md file:border file:border-input file:text-xs file:font-medium file:bg-muted hover:file:bg-muted/80 cursor-pointer"
                  />
                </div>
              </div>

              <div className="px-6 py-4 border-t border-border bg-muted/20 flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setDoneFor(null)}
                  className="rounded-md border border-input bg-card px-4 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs"
                >
                  تأكيد الإنجاز
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Finish Task Modal */}
      {finishing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <h2 className="text-lg font-bold text-foreground">إنهاء المهمة واعتمادها</h2>
              <button
                type="button"
                onClick={() => setFinishing(false)}
                className="text-muted-foreground hover:text-foreground text-lg px-2 py-1 rounded-md hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            <form onSubmit={finish} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-foreground">
                    تاريخ الإنجاز النهائي
                  </label>
                  <input
                    type="date"
                    required
                    value={doneOn}
                    onChange={(e) => setDoneOn(e.target.value)}
                    className="block w-full rounded-md border border-input bg-background p-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-foreground">
                    تقرير / ملاحظات ختامية {task.steps.length === 0 && '(إلزامية لمهمة بلا خطوات)'}
                  </label>
                  <textarea
                    required={task.steps.length === 0}
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    rows={4}
                    placeholder="خلاصة إنجاز المهمة..."
                    className="block w-full rounded-md border border-input bg-background p-2 text-xs shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                </div>
              </div>

              <div className="px-6 py-4 border-t border-border bg-muted/20 flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setFinishing(false)}
                  className="rounded-md border border-input bg-card px-4 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs"
                >
                  تأكيد إنهاء المهمة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
