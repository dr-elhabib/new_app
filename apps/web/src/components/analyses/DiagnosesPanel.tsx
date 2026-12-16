'use client';

import { useState } from 'react';
import Link from 'next/link';
import { SlidersHorizontal, Stethoscope } from 'lucide-react';
import type {
  DiagnosisGroup,
  Finding,
  HandledActionLink,
  ProposedGroup,
} from '@oriachad/shared';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

export type DiagnosesResultSlice = Pick<
  { findings: Finding[]; byDiagnosis: DiagnosisGroup[]; proposedGroups: ProposedGroup[] },
  'findings' | 'byDiagnosis' | 'proposedGroups'
>;

interface DiagnosesPanelProps {
  result: DiagnosesResultSlice;
  /** Actions work on the saved copy: disabled until the result is saved. */
  canAct: boolean;
  busy: boolean;
  handledLinks?: Record<string, HandledActionLink>;
  createdGroups?: Record<string, number>;
  onAcceptGroup: (ruleId: number) => void;
  onPlanInterview: (ruleId: number, studentId: number) => void;
  onCreateFollowUp: (ruleId: number, studentId: number) => void;
}

/** The student rule that put this student under this diagnosis (first one if several did). */
export function ruleIdFor(
  result: DiagnosesResultSlice,
  diagnosisId: number,
  studentId: number,
): number | null {
  const f = result.findings.find(
    (x) =>
      x.target.kind === 'STUDENT' && x.target.id === studentId && x.diagnosis.id === diagnosisId,
  );
  return f?.ruleId ?? null;
}

/** Findings grouped by diagnosis, each with its "why" lines, and the actions they lead to. */
export function DiagnosesPanel({
  result,
  canAct,
  busy,
  handledLinks,
  createdGroups,
  onAcceptGroup,
  onPlanInterview,
  onCreateFollowUp,
}: DiagnosesPanelProps) {
  const [pendingAction, setPendingAction] = useState<{
    kind: 'interview' | 'followup';
    ruleId: number;
    studentId: number;
    studentName: string;
    diagnosisTitle: string;
  } | null>(null);

  if (result.byDiagnosis.length === 0) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-8 text-center">
        <span className="inline-flex size-11 items-center justify-center rounded-2xl border border-violet-200 bg-violet-50 text-violet-600">
          <Stethoscope className="size-5" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-slate-900">لا توجد تشخيصات مفعّلة لهذا الفصل</h3>
          <p className="text-xs text-slate-500">
            لم يتم ضبط شروط التشخيص التلقائي بعد (مثل عتبة التعثر في المواد الأساسية أو التراجع مقارنة بالفصل السابق).
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <Link
            href="/admin/diagnoses"
            className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-[#1E293B] px-3.5 text-xs font-semibold text-white hover:bg-[#0F172A] transition-colors"
          >
            <SlidersHorizontal className="size-3.5" aria-hidden="true" />
            <span>ضبط شروط التشخيص</span>
          </Link>
          <Link
            href="/casework/catalogue"
            className="inline-flex h-8 items-center rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            استعراض دليل التشخيص
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {!canAct && (
        <p className="text-xs text-amber-700">احفظ النتيجة أولاً لإنشاء فوج أو برمجة مقابلة.</p>
      )}
      {result.proposedGroups.length > 0 && (
        <section className="space-y-1.5">
          <h3 className="text-sm font-semibold text-slate-700">أفواج إرشادية مقترحة</h3>
          <ul className="space-y-1">
            {result.proposedGroups.map((g) => {
              const createdGroupId = createdGroups?.[String(g.ruleId)];
              return (
                <li key={g.ruleId} className="flex items-center justify-between gap-3 text-xs">
                  <span>{`${g.nameAr} (${g.studentIds.length} تلميذ)`}</span>
                  {createdGroupId ? (
                    <Link
                      href={`/casework/groups/${createdGroupId}`}
                      className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 hover:bg-emerald-100"
                    >
                      عرض المجموعة
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAct || busy}
                      aria-label={`إنشاء فوج «${g.nameAr}»`}
                      onClick={() => onAcceptGroup(g.ruleId)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-50 disabled:opacity-40"
                    >
                      إنشاء فوج
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {result.byDiagnosis.map((group) => (
        <section key={group.diagnosis.id} className="space-y-1.5">
          <h3 className="text-sm font-semibold text-slate-800">{group.diagnosis.titleAr}</h3>
          <ul className="divide-y divide-slate-100 text-xs">
            {group.students.map((s) => {
              const ruleId = ruleIdFor(result, group.diagnosis.id, s.studentId);
              const link = handledLinks?.[`${s.studentId}:${group.diagnosis.id}`];
              return (
                <li key={s.studentId} className="flex items-start justify-between gap-3 py-1.5">
                  <div>
                    <div className="font-semibold text-slate-800">{s.nameAr}</div>
                    {s.whyAr.map((line) => (
                      <div key={line} className="text-slate-600">
                        {line}
                      </div>
                    ))}
                  </div>
                  {ruleId !== null && (
                    <div className="flex shrink-0 items-center gap-1.5">
                      {link?.interviewId ? (
                        <Link
                          href={`/casework/interviews/${link.interviewId}`}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          عرض المقابلة
                        </Link>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAct || busy}
                          aria-label={`برمجة مقابلة لـ ${s.nameAr}`}
                          onClick={() =>
                            setPendingAction({
                              kind: 'interview',
                              ruleId,
                              studentId: s.studentId,
                              studentName: s.nameAr,
                              diagnosisTitle: group.diagnosis.titleAr,
                            })
                          }
                          className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-50 disabled:opacity-40"
                        >
                          برمجة مقابلة
                        </button>
                      )}
                      {link?.followUpId ? (
                        <Link
                          href={`/casework/follow-ups/${link.followUpId}`}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          عرض المتابعة
                        </Link>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAct || busy}
                          aria-label={`فتح بطاقة متابعة لـ ${s.nameAr}`}
                          onClick={() =>
                            setPendingAction({
                              kind: 'followup',
                              ruleId,
                              studentId: s.studentId,
                              studentName: s.nameAr,
                              diagnosisTitle: group.diagnosis.titleAr,
                            })
                          }
                          className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-50 disabled:opacity-40"
                        >
                          بطاقة متابعة
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
            {group.others.map((f) => (
              <li key={`${f.target.kind}-${f.target.id}-${f.ruleId}`} className="py-1.5">
                <div className="font-semibold text-slate-800">{f.target.labelAr}</div>
                <div className="text-slate-600">{f.whyAr}</div>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <ConfirmDialog
        open={pendingAction !== null}
        onOpenChange={(open) => !open && setPendingAction(null)}
        title={
          pendingAction?.kind === 'interview' ? 'تأكيد برمجة مقابلة' : 'تأكيد فتح بطاقة متابعة'
        }
        description={
          pendingAction
            ? pendingAction.kind === 'interview'
              ? `سيتم برمجة مقابلة فردية للتلميذ ${pendingAction.studentName} بخصوص «${pendingAction.diagnosisTitle}».`
              : `سيتم فتح بطاقة متابعة للتلميذ ${pendingAction.studentName} بخصوص «${pendingAction.diagnosisTitle}».`
            : ''
        }
        confirmLabel={pendingAction?.kind === 'interview' ? 'تأكيد البرمجة' : 'تأكيد الفتح'}
        busy={busy}
        onConfirm={() => {
          if (!pendingAction) return;
          const act = pendingAction;
          setPendingAction(null);
          if (act.kind === 'interview') {
            onPlanInterview(act.ruleId, act.studentId);
          } else {
            onCreateFollowUp(act.ruleId, act.studentId);
          }
        }}
      />
    </div>
  );
}
