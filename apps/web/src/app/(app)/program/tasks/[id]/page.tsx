'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  type CardStepKind,
  parseStepTarget,
  type StoredFile,
  type TaskStepView,
  type TaskView,
  todayInAlgiers,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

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

  const call = useCallback(
    async (path: string, body?: unknown) => {
      try {
        const t = await apiFetch<TaskView>(`/tasks/${id}${path}`, {
          method: path ? 'POST' : 'GET',
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        setTask(t);
        return true;
      } catch (e: unknown) {
        setMsg({ type: 'err', text: e instanceof Error ? e.message : 'تعذّر تنفيذ العملية.' });
        return false;
      }
    },
    [id],
  );

  useEffect(() => {
    void call('');
  }, [call]);

  const submitStep = async (e: React.FormEvent) => {
    e.preventDefault();
    if (doneFor === null) return;
    let attachmentFileId: number | null = null;
    if (file) {
      const form = new FormData();
      form.append('file', file);
      try {
        attachmentFileId = (
          await apiFetch<StoredFile>('/files?kind=ATTACHMENT', { method: 'POST', body: form })
        ).id;
      } catch (err: unknown) {
        setMsg({ type: 'err', text: err instanceof Error ? err.message : 'فشل رفع المرفق.' });
        return;
      }
    }
    if (await call(`/steps/${doneFor}/done`, { doneOn, note: note || null, attachmentFileId })) {
      setDoneFor(null);
      setNote('');
      setFile(null);
    }
  };

  const finish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await call('/done', { doneOn, feedback: feedback || null })) {
      setFinishing(false);
      setMsg({ type: 'ok', text: 'أُنهيت المهمة.' });
    }
  };

  if (!task) {
    return (
      <div className="p-12 text-center text-sm text-muted-foreground">
        {msg?.text ?? 'جاري التحميل...'}
      </div>
    );
  }

  const pct = task.progress.total
    ? Math.round((task.progress.done / task.progress.total) * 100)
    : 0;
  const inProgress = task.status === 'IN_PROGRESS';

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold">{task.titleAr}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {task.plannedStart} → {task.plannedEnd}
            {task.overdue && <span className="ms-2 text-rose-600">متأخرة</span>}
          </p>
        </div>
        <div className="flex gap-2">
          {(task.status === 'PLANNED' || task.status === 'PAUSED') && (
            <button
              type="button"
              onClick={() => call('/start')}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              بدء المهمة
            </button>
          )}
          {inProgress && (
            <button
              type="button"
              onClick={() => setFinishing(true)}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              إنهاء المهمة
            </button>
          )}
          {task.status === 'DONE' && (
            <button
              type="button"
              onClick={() => call('/reopen')}
              className="px-4 py-2 border rounded-md text-sm hover:bg-muted"
            >
              إعادة فتح
            </button>
          )}
          <Link href="/program/year" className="px-4 py-2 border rounded-md text-sm hover:bg-muted">
            البرنامج
          </Link>
        </div>
      </div>

      {msg && (
        <div
          className={`p-3 rounded-md text-sm border ${msg.type === 'ok' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-destructive/10 text-destructive border-destructive/20'}`}
        >
          {msg.text}
        </div>
      )}

      <div>
        <div
          className="h-2 bg-muted rounded"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="h-2 bg-emerald-500 rounded" style={{ width: `${pct}%` }} />
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          {task.progress.done}/{task.progress.total} خطوات
        </p>
      </div>

      {finishing && (
        <form onSubmit={finish} className="p-4 border rounded-lg bg-card space-y-3">
          <h2 className="font-bold">إنهاء المهمة</h2>
          <label className="block text-sm">
            تاريخ الإنجاز
            <input
              type="date"
              required
              value={doneOn}
              onChange={(e) => setDoneOn(e.target.value)}
              className="block mt-1 border rounded p-1.5 bg-background"
            />
          </label>
          <label className="block text-sm">
            ملاحظات {task.steps.length === 0 && '(إلزامية لمهمة بلا خطوات)'}
            <textarea
              required={task.steps.length === 0}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              className="block w-full mt-1 border rounded p-1.5 bg-background"
              rows={3}
            />
          </label>
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => setFinishing(false)}
              className="px-3 py-1.5 border rounded text-sm"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 bg-primary text-primary-foreground rounded text-sm"
            >
              تأكيد
            </button>
          </div>
        </form>
      )}

      {task.status === 'PLANNED' ? (
        <p className="p-6 text-center text-sm text-muted-foreground border border-dashed rounded-md">
          ابدأ المهمة لتثبيت خطواتها والعمل عليها.
        </p>
      ) : (
        <ol className="space-y-2">
          {task.steps.map((step) => {
            const link = stepLink(step);
            return (
              <li key={step.position} className="p-3 border rounded-lg bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span aria-hidden>{step.done ? '✅' : step.blocked ? '🔒' : '⬜'}</span>
                    <span className={step.done ? 'line-through text-muted-foreground' : ''}>
                      {step.position}. {step.titleAr}
                    </span>
                    {step.blocked && (
                      <span className="sr-only">مقفلة حتى إنجاز الخطوات السابقة</span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {link && (
                      <Link
                        href={link.href}
                        className="px-2 py-1 border rounded text-xs hover:bg-muted"
                      >
                        {link.label}
                      </Link>
                    )}
                    {step.kind === 'CHECK' ? (
                      <span className="px-2 py-1 text-xs text-muted-foreground">
                        {step.done ? 'تحقق تلقائيًا' : 'يُتحقق تلقائيًا'}
                      </span>
                    ) : step.done ? (
                      inProgress && (
                        <button
                          type="button"
                          onClick={() => call(`/steps/${step.position}/undo`)}
                          className="px-2 py-1 border rounded text-xs hover:bg-muted"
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
                          className="px-2 py-1 bg-primary text-primary-foreground rounded text-xs"
                        >
                          تم
                        </button>
                      )
                    )}
                  </div>
                </div>
                {step.done && (step.doneOn || step.note) && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {step.doneOn} {step.note && `— ${step.note}`}{' '}
                    {step.attachmentFileId && '· مرفق'}
                  </p>
                )}
                {doneFor === step.position && (
                  <form onSubmit={submitStep} className="mt-3 space-y-2 border-t pt-3">
                    <label className="block text-sm">
                      التاريخ
                      <input
                        type="date"
                        required
                        value={doneOn}
                        onChange={(e) => setDoneOn(e.target.value)}
                        className="block mt-1 border rounded p-1.5 bg-background"
                      />
                    </label>
                    <label className="block text-sm">
                      ملاحظة
                      <textarea
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        rows={2}
                        className="block w-full mt-1 border rounded p-1.5 bg-background"
                      />
                    </label>
                    <label className="block text-sm">
                      مرفق (اختياري)
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.xlsx"
                        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                        className="block mt-1 text-xs"
                      />
                    </label>
                    <div className="flex gap-2 justify-end">
                      <button
                        type="button"
                        onClick={() => setDoneFor(null)}
                        className="px-3 py-1 border rounded text-xs"
                      >
                        إلغاء
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1 bg-primary text-primary-foreground rounded text-xs"
                      >
                        حفظ
                      </button>
                    </div>
                  </form>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
