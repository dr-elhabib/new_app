'use client';

import Link from 'next/link';
import { type CardStepKind, parseStepTarget, type TaskStepView } from '@oriachad/shared';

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

function lessonPlanText(step: TaskStepView): string | null {
  const t = parseStepTarget(step.kind as CardStepKind, step.target);
  return t?.kind === 'LESSON_PLAN' && t.text ? t.text : null;
}

export interface TaskStepsListProps {
  steps: TaskStepView[];
  isPlanned: boolean;
  inProgress: boolean;
  onCompleteStep: (position: number) => void;
  onUndoStep: (position: number) => void;
}

export function TaskStepsList({
  steps,
  isPlanned,
  inProgress,
  onCompleteStep,
  onUndoStep,
}: TaskStepsListProps) {
  return (
    <div className="space-y-3 pt-6">
      <h3 className="text-sm font-bold text-foreground">خطوات المهمة</h3>

      {isPlanned ? (
        <p className="p-8 text-center text-xs text-muted-foreground border border-dashed rounded-xl">
          اضغط «بدء المهمة» في الشريط العلوي لتثبيت خطواتها والبدء في تنفيذها وتأكيد إنجازها.
        </p>
      ) : (
        <ol className="space-y-2.5">
          {steps.map((step) => {
            const link = stepLink(step);
            const lessonTopic = lessonPlanText(step);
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
                    {lessonTopic && (
                      <span className="text-[11px] text-primary bg-primary/10 px-2 py-0.5 rounded">
                        موضوع الحصة: {lessonTopic}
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
                          onClick={() => onUndoStep(step.position)}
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
                          onClick={() => onCompleteStep(step.position)}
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
  );
}
