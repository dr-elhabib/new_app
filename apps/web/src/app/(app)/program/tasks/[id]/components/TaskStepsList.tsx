'use client';

import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpLeft,
  Calendar,
  Check,
  FileText,
  ListChecks,
  Lock,
  Sparkles,
} from 'lucide-react';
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

const LONG_DATE_AR = new Intl.DateTimeFormat('ar-DZ', { dateStyle: 'long' });

function formatStepDateAr(isoDate: string): string {
  try {
    return LONG_DATE_AR.format(new Date(`${isoDate}T00:00:00`));
  } catch {
    return isoDate;
  }
}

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

function blockedReasonLabel(step: TaskStepView): string {
  if (step.dependsOnPositions.length > 0) {
    const lastDep = step.dependsOnPositions[step.dependsOnPositions.length - 1];
    return `تُفتح بعد إنجاز الخطوة ${lastDep}`;
  }
  return 'مقفلة حتى إنجاز ما قبلها';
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
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex items-start gap-3 pb-3 border-b border-border">
        <div className="size-8 rounded-lg bg-muted/70 border border-border flex items-center justify-center shrink-0 mt-0.5">
          <ListChecks className="size-4 text-foreground" aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-foreground">خطوات تنفيذ المهمة</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            تُفتح كل خطوة تلقائيًا فور إتمام الخطوة التي تسبقها
          </p>
        </div>
      </div>

      {isPlanned && (
        <p className="px-4 py-3 text-xs text-muted-foreground border border-dashed rounded-xl bg-muted/20">
          اضغط «بدء المهمة» في الشريط العلوي لتثبيت خطواتها والبدء في تنفيذها وتأكيد إنجازها.
        </p>
      )}

      {steps.length > 0 && (
        <ol className="space-y-3">
          {steps.map((step) => {
            const link = stepLink(step);
            const lessonTopic = lessonPlanText(step);
            const isAutoDone = step.done && step.completionMode === StepCompletionMode.AUTO;
            const isBlocked = !step.done && step.blocked;
            const isCurrent = !step.done && !step.blocked;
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
              <li key={step.position} className="flex items-start gap-3">
                {/* Step Status Circle */}
                <div
                  aria-hidden="true"
                  className={`size-7 rounded-full flex items-center justify-center shrink-0 mt-3.5 text-xs font-bold tabular-nums transition-colors ${
                    step.done
                      ? 'bg-emerald-500 text-white'
                      : isCurrent
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'bg-muted text-muted-foreground border border-border'
                  }`}
                >
                  {step.done ? (
                    <Check className="size-4 stroke-[2.5]" />
                  ) : isBlocked ? (
                    <Lock className="size-3.5" />
                  ) : (
                    step.position
                  )}
                </div>

                {/* Step Card */}
                <div
                  className={`flex-1 min-w-0 rounded-xl border p-4 transition-colors ${
                    step.done
                      ? 'border-emerald-500/30 bg-emerald-500/[0.04]'
                      : isCurrent
                        ? 'border-slate-800/80 bg-card shadow-xs'
                        : 'border-border/70 bg-muted/20 opacity-80'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span
                        className={`text-xs sm:text-sm ${
                          step.done
                            ? 'line-through text-muted-foreground font-medium'
                            : isCurrent
                              ? 'font-bold text-foreground'
                              : 'font-medium text-muted-foreground'
                        }`}
                      >
                        {step.position}. {step.titleAr}
                      </span>

                      {isAutoDone && (
                        <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 border border-emerald-500/20">
                          ✓ أُنجزت تلقائيًا
                        </span>
                      )}

                      {isCurrent && (
                        <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium bg-muted text-foreground border border-border">
                          الخطوة الحالية
                        </span>
                      )}

                      {step.kind === 'CHECK' && !step.done && (
                        <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-amber-500/10 text-amber-800 border border-amber-500/25">
                          <Sparkles className="size-3" aria-hidden="true" />
                          <span>يُتحقق تلقائيًا</span>
                        </span>
                      )}

                      {isBlocked && (
                        <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] text-muted-foreground bg-muted/80 border border-border/60">
                          {blockedReasonLabel(step)}
                        </span>
                      )}

                      {lessonTopic && (
                        <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium text-primary bg-primary/10 border border-primary/20">
                          موضوع الحصة: {lessonTopic}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {link &&
                        (step.kind === 'DOWNLOAD' ? (
                          <a
                            href={link.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={
                              trackableDownload ? () => onTrackDownload(step.position) : undefined
                            }
                            className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors ${
                              isCurrent
                                ? 'bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs'
                                : 'border border-input bg-background hover:bg-muted text-foreground'
                            }`}
                          >
                            <span>{link.label}</span>
                          </a>
                        ) : isBlocked ? (
                          <span className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-border bg-muted/60 px-3 text-xs font-medium text-muted-foreground cursor-not-allowed">
                            <Lock className="size-3" aria-hidden="true" />
                            <span>{link.label}</span>
                          </span>
                        ) : (
                          <Link
                            href={link.href}
                            className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors ${
                              isCurrent
                                ? 'bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs'
                                : 'border border-input bg-background hover:bg-muted text-foreground'
                            }`}
                          >
                            <span>{link.label}</span>
                            {isCurrent ? (
                              <ArrowLeft className="size-3.5" aria-hidden="true" />
                            ) : (
                              <ArrowUpLeft className="size-3.5 text-muted-foreground" aria-hidden="true" />
                            )}
                          </Link>
                        ))}

                      {step.kind !== 'CHECK' &&
                        (step.done ? (
                          inProgress && (
                            <button
                              type="button"
                              onClick={() => onUndoStep(step.position)}
                              className="inline-flex h-8 items-center justify-center rounded-lg border border-input bg-background px-3 text-xs font-medium hover:bg-muted transition-colors text-muted-foreground"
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
                              className="inline-flex h-8 items-center justify-center rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs"
                            >
                              تأكيد الإنجاز
                            </button>
                          )
                        ))}
                    </div>
                  </div>

                  {showSuggestedBanner && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-900">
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
                    <div className="mt-3 pt-2.5 border-t border-emerald-500/15 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                      {step.doneOn && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="size-3 text-emerald-600" aria-hidden="true" />
                          <span>أُنجزت بتاريخ: {formatStepDateAr(step.doneOn)}</span>
                        </span>
                      )}
                      {step.note && <span>— {step.note}</span>}
                      {isAutoDone && step.autoSourceRef && (
                        <span className="inline-flex items-center gap-1">
                          <FileText className="size-3" aria-hidden="true" />
                          <span>المصدر: {formatAutoSourceRef(step.autoSourceRef)}</span>
                        </span>
                      )}
                      {step.attachmentFileId && <span>· (مرفق متوفر)</span>}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
