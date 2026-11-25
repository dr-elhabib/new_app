'use client';

import Link from 'next/link';
import {
  type CardStepKind,
  parseStepTarget,
  STEP_CHECK_OPTIONS,
  StepCompletionMode,
  type TaskStepView,
} from '@oriachad/shared';

const ANALYSIS_ROUTES: Record<string, string> = {
  PAST_SCHOOLING: '/analyses/past-schooling',
};

const ANALYSIS_LABELS: Record<string, string> = {
  PAST_SCHOOLING: 'تحليل الماضي الدراسي',
};

const TERM_LABELS: Record<string, string> = {
  T1: 'الفصل الأول',
  T2: 'الفصل الثاني',
  T3: 'الفصل الثالث',
};

const CHECK_LABELS: Record<string, string> = Object.fromEntries(
  STEP_CHECK_OPTIONS.map((o) => [o.value, o.labelAr]),
);

function formatAutoSourceRef(ref: string): string {
  if (ref === 'DOWNLOAD') return 'تحميل الملف';
  const [head, term] = ref.split(':');
  const termSuffix = term && TERM_LABELS[term] ? ` (${TERM_LABELS[term]})` : '';
  if (head && CHECK_LABELS[head]) return `${CHECK_LABELS[head]}${termSuffix}`;
  if (head && ANALYSIS_LABELS[head]) return `${ANALYSIS_LABELS[head]}${termSuffix}`;
  return ref;
}

const CHECK_LINKS: Record<string, { href: string; label: string }> = {
  'students.imported': { href: '/data/students?import=1', label: 'استيراد التلاميذ' },
  'grades.previousYearImported': { href: '/data/grades/import', label: 'استيراد النقاط' },
  'grades.complete': { href: '/data/grades/import', label: 'استيراد النقاط' },
  'interviews.logged': { href: '/casework/interviews', label: 'المقابلات' },
  'groups.created': { href: '/casework/groups', label: 'الأفواج' },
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
  if (t.kind === 'CHECK') return CHECK_LINKS[t.check] ?? null;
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
  onTrackDownload: (position: number) => void;
  onConfirmSuggested: (position: number) => void;
}

export function TaskStepsList({
  steps,
  isPlanned,
  inProgress,
  onCompleteStep,
  onUndoStep,
  onTrackDownload,
  onConfirmSuggested,
}: TaskStepsListProps) {
  return (
    <div className="space-y-3 pt-6">
      <h3 className="text-sm font-bold text-foreground">خطوات المهمة</h3>

      {isPlanned && (
        <p className="px-4 py-3 text-xs text-muted-foreground border border-dashed rounded-xl bg-muted/10">
          اضغط «بدء المهمة» في الشريط العلوي لتثبيت خطواتها والبدء في تنفيذها وتأكيد إنجازها.
        </p>
      )}

      {steps.length > 0 && (
        <ol className="space-y-2.5">
          {steps.map((step) => {
            const link = stepLink(step);
            const lessonTopic = lessonPlanText(step);
            const isAutoDone = step.done && step.completionMode === StepCompletionMode.AUTO;
            const trackableDownload =
              step.kind === 'DOWNLOAD' && inProgress && !step.done && !step.blocked;
            const showSuggestedBanner =
              !step.done &&
              step.suggestedDone &&
              step.kind === 'SCREEN_LINK' &&
              inProgress &&
              !step.blocked;
            const showFooter =
              step.done &&
              Boolean(step.doneOn || step.note || (isAutoDone && step.autoSourceRef));

            return (
              <li
                key={step.position}
                className="p-4 border border-border rounded-xl bg-muted/20 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2.5">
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
                    {isAutoDone && (
                      <span className="inline-flex items-center rounded px-2 py-0.5 text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 border border-emerald-500/20">
                        ✓ أُنجزت تلقائيًا
                      </span>
                    )}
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
                    {link &&
                      (step.kind === 'DOWNLOAD' ? (
                        <a
                          href={link.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={
                            trackableDownload ? () => onTrackDownload(step.position) : undefined
                          }
                          className="inline-flex h-7 items-center justify-center rounded-md border border-input bg-card px-2.5 text-xs font-medium hover:bg-muted transition-colors"
                        >
                          {link.label}
                        </a>
                      ) : (
                        <Link
                          href={link.href}
                          className="inline-flex h-7 items-center justify-center rounded-md border border-input bg-card px-2.5 text-xs font-medium hover:bg-muted transition-colors"
                        >
                          {link.label}
                        </Link>
                      ))}
                    {step.kind === 'CHECK' ? (
                      !step.done && (
                        <span className="text-xs text-muted-foreground">يُتحقق تلقائيًا</span>
                      )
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
                {showSuggestedBanner && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-900">
                    <span>يبدو أنك أنجزت هذه الخطوة في الشاشة المرتبطة. هل تريد تأكيد الإنجاز؟</span>
                    <button
                      type="button"
                      onClick={() => onConfirmSuggested(step.position)}
                      className="inline-flex h-7 items-center justify-center rounded-md bg-amber-600 px-3 text-xs font-medium text-white hover:bg-amber-700 transition-colors"
                    >
                      تأكيد سريع
                    </button>
                  </div>
                )}
                {showFooter && (
                  <p className="text-[11px] text-muted-foreground pt-1 border-t border-border">
                    {step.doneOn && `أُنجزت بتاريخ: ${step.doneOn}`}
                    {step.note && ` — ${step.note}`}
                    {isAutoDone && step.autoSourceRef && (
                      <span className="ms-2">
                        · المصدر: {formatAutoSourceRef(step.autoSourceRef)}
                      </span>
                    )}
                    {step.attachmentFileId && ' · (مرفق متوفر)'}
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
