'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  type Finding,
  formatClassCodeAr,
  HANDLED_STATE_LABELS,
  type HandledActionLink,
  type HandledState,
  type OrientationStation,
  type ProgressiveStudentRow,
  type ProposedGroup,
} from '@oriachad/shared';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { formatAverageAr, formatDeltaAr } from '@/lib/dashboard-format';
import { cn } from '@/lib/utils';
import { buildCounselorHints, generalAverageDelta } from './counselor-hints';

interface ProgressiveWorkListProps {
  station: OrientationStation;
  students: ProgressiveStudentRow[];
  findings: Finding[];
  proposedGroups: ProposedGroup[];
  handled: Record<string, HandledState>;
  handledLinks?: Record<string, HandledActionLink>;
  createdGroups?: Record<string, number>;
  busy: boolean;
  readOnly: boolean;
  onSelectStudent: (student: ProgressiveStudentRow) => void;
  onPlanInterview: (ruleId: number, studentId: number) => void;
  onOpenFollowUp: (ruleId: number, studentId: number) => void;
  onAcceptGroup: (ruleId: number) => void;
}

const BADGE_CLASS: Record<HandledState, string> = {
  NOT_HANDLED: 'bg-rose-50 text-rose-700 border-rose-200',
  SCHEDULED: 'bg-amber-50 text-amber-800 border-amber-200',
  HANDLED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export function ProgressiveWorkList({
  station,
  students,
  findings,
  proposedGroups,
  handled,
  handledLinks,
  createdGroups,
  busy,
  readOnly,
  onSelectStudent,
  onPlanInterview,
  onOpenFollowUp,
  onAcceptGroup,
}: ProgressiveWorkListProps) {
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [diagnosisFilter, setDiagnosisFilter] = useState<string>('ALL');
  const [onlyUnhandled, setOnlyUnhandled] = useState(false);
  const [pendingAction, setPendingAction] = useState<{
    kind: 'interview' | 'followup';
    ruleId: number;
    studentId: number;
    studentName: string;
    diagnosisTitle: string;
  } | null>(null);

  const studentById = useMemo(
    () => new Map(students.map((s) => [s.studentId, s])),
    [students],
  );

  const studentFindings = useMemo(() => {
    const map = new Map<number, Finding[]>();
    for (const f of findings) {
      if (f.target.kind !== 'STUDENT') continue;
      const sid = Number(f.target.id);
      map.set(sid, [...(map.get(sid) ?? []), f]);
    }
    return map;
  }, [findings]);

  const rows = useMemo(() => {
    const list: Array<{ student: ProgressiveStudentRow; items: Finding[] }> = [];
    for (const [sid, items] of studentFindings) {
      const st = studentById.get(sid);
      if (!st) continue;
      list.push({ student: st, items });
    }
    list.sort(
      (a, b) =>
        b.items.length - a.items.length ||
        a.student.classCode.localeCompare(b.student.classCode, 'ar') ||
        a.student.nameAr.localeCompare(b.student.nameAr, 'ar'),
    );
    return list;
  }, [studentById, studentFindings]);

  const classOptions = useMemo(
    () => [...new Set(rows.map((r) => r.student.classCode))].sort((a, b) => a.localeCompare(b, 'ar')),
    [rows],
  );

  const diagnosisOptions = useMemo(() => {
    const map = new Map<number, string>();
    for (const r of rows) {
      for (const f of r.items) map.set(f.diagnosis.id, f.diagnosis.titleAr);
    }
    return [...map.entries()].map(([id, titleAr]) => ({ id, titleAr }));
  }, [rows]);

  const filtered = useMemo(() => {
    return rows.filter(({ student, items }) => {
      if (classFilter !== 'ALL' && student.classCode !== classFilter) return false;
      if (
        diagnosisFilter !== 'ALL' &&
        !items.some((f) => String(f.diagnosis.id) === diagnosisFilter)
      ) {
        return false;
      }
      if (onlyUnhandled) {
        const hasUnhandled = items.some(
          (f) => (handled[`${student.studentId}:${f.diagnosis.id}`] ?? 'NOT_HANDLED') === 'NOT_HANDLED',
        );
        if (!hasUnhandled) return false;
      }
      return true;
    });
  }, [classFilter, diagnosisFilter, handled, onlyUnhandled, rows]);

  const stateCounts = useMemo(() => {
    const counts: Record<HandledState, number> = { NOT_HANDLED: 0, SCHEDULED: 0, HANDLED: 0 };
    for (const r of rows) {
      for (const f of r.items) {
        const s = handled[`${r.student.studentId}:${f.diagnosis.id}`] ?? 'NOT_HANDLED';
        counts[s] += 1;
      }
    }
    return counts;
  }, [handled, rows]);

  return (
    <div aria-label="قائمة التدخل" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-slate-900">قائمة التدخل والمتابعة</h2>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="text-slate-500">التلاميذ ذوو المؤشرات ({rows.length})</span>
            <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 font-semibold text-rose-700 tabular-nums">
              لم تعالج: {stateCounts.NOT_HANDLED}
            </span>
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 font-semibold text-amber-800 tabular-nums">
              مبرمجة: {stateCounts.SCHEDULED}
            </span>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700 tabular-nums">
              عولجت: {stateCounts.HANDLED}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="تصفية حسب القسم"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="h-8 rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
          >
            <option value="ALL">كل الأقسام</option>
            {classOptions.map((c) => (
              <option key={c} value={c}>
                {formatClassCodeAr(c)}
              </option>
            ))}
          </select>

          <select
            aria-label="تصفية حسب التشخيص"
            value={diagnosisFilter}
            onChange={(e) => setDiagnosisFilter(e.target.value)}
            className="h-8 rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
          >
            <option value="ALL">كل المؤشرات</option>
            {diagnosisOptions.map((d) => (
              <option key={d.id} value={String(d.id)}>
                {d.titleAr}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setOnlyUnhandled((v) => !v)}
            aria-pressed={onlyUnhandled}
            className={cn(
              'h-8 rounded-xl border px-3 text-xs font-semibold transition-colors',
              onlyUnhandled
                ? 'border-[#1E293B] bg-[#1E293B] text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
            )}
          >
            لم تعالج فقط
          </button>
        </div>
      </div>

      {proposedGroups.length > 0 && !readOnly && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/60 p-3">
          <span className="text-xs font-semibold text-indigo-900">أفواج مقترحة:</span>
          {proposedGroups.map((g) => {
            const createdGroupId = createdGroups?.[String(g.ruleId)];
            if (createdGroupId) {
              return (
                <Link
                  key={g.ruleId}
                  href={`/casework/groups/${createdGroupId}`}
                  className="inline-flex h-7 items-center rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                >
                  عرض المجموعة «{g.nameAr}»
                </Link>
              );
            }
            return (
              <Button
                key={g.ruleId}
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => onAcceptGroup(g.ruleId)}
                className="h-7 rounded-lg bg-white text-xs"
              >
                إنشاء فوج «{g.nameAr}» ({g.studentIds.length})
              </Button>
            );
          })}
        </div>
      )}

      {filtered.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-500">
          لا توجد حالات مطابقة للتصفية الحالية.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {filtered.map(({ student, items }) => {
            const summary =
              station === 'T1T2' && student.previous
                ? `${student.previous.proposedOptionNameAr ?? 'بلا اقتراح'} ← ${student.current.proposedOptionNameAr ?? 'بلا اقتراح'}`
                : (student.current.proposedOptionNameAr ?? 'بلا اقتراح');
            const avgDelta = generalAverageDelta(student);
            const firstWish = student.current.wishes[0];
            const hints = buildCounselorHints(student);

            return (
              <li key={student.studentId} className="py-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectStudent(student)}
                      className="text-sm font-bold text-slate-900 hover:underline text-start"
                    >
                      {student.nameAr}
                    </button>
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {formatClassCodeAr(student.classCode)}
                    </span>
                    <span className="text-xs text-slate-500">{summary}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums text-slate-600">
                    <span>
                      المعدل:{' '}
                      <strong className="text-slate-900">
                        {formatAverageAr(student.current.generalAverage)}
                      </strong>
                      {avgDelta !== null && (
                        <span
                          className={cn(
                            'ms-1 font-semibold',
                            avgDelta < 0 ? 'text-rose-600' : avgDelta > 0 ? 'text-emerald-600' : 'text-slate-500',
                          )}
                        >
                          ({formatDeltaAr(avgDelta)})
                        </span>
                      )}
                    </span>
                    {firstWish && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5">
                        ر1: {firstWish.optionNameAr}
                        {firstWish.profileAverage !== null && ` (${formatAverageAr(firstWish.profileAverage)})`}
                      </span>
                    )}
                  </div>
                </div>
                {hints[0] && (
                  <p className="text-[11px] font-medium text-slate-600 ps-3">
                    توجيه مقترح: {hints[0].labelAr}
                  </p>
                )}

                <ul className="space-y-1.5 ps-3">
                  {items.map((f) => {
                    const key = `${student.studentId}:${f.diagnosis.id}`;
                    const state = handled[key] ?? 'NOT_HANDLED';
                    const link = handledLinks?.[key];
                    return (
                      <li
                        key={`${f.ruleId}-${f.diagnosis.id}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs"
                      >
                        <div className="space-y-0.5">
                          <span className="font-semibold text-slate-800">{f.diagnosis.titleAr}</span>
                          {f.whyAr && <p className="text-slate-600">{f.whyAr}</p>}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              'rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                              BADGE_CLASS[state],
                            )}
                          >
                            {HANDLED_STATE_LABELS[state]}
                          </span>
                          {!readOnly && (
                            <>
                              {link?.interviewId ? (
                                <Button
                                  asChild
                                  size="sm"
                                  variant="outline"
                                  className="h-7 rounded-lg border-emerald-200 bg-emerald-50 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                                >
                                  <Link href={`/casework/interviews/${link.interviewId}`}>
                                    عرض المقابلة
                                  </Link>
                                </Button>
                              ) : (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={busy}
                                  onClick={() =>
                                    setPendingAction({
                                      kind: 'interview',
                                      ruleId: f.ruleId,
                                      studentId: student.studentId,
                                      studentName: student.nameAr,
                                      diagnosisTitle: f.diagnosis.titleAr,
                                    })
                                  }
                                  className="h-7 rounded-lg text-[11px]"
                                >
                                  مقابلة
                                </Button>
                              )}
                              {link?.followUpId ? (
                                <Button
                                  asChild
                                  size="sm"
                                  variant="outline"
                                  className="h-7 rounded-lg border-emerald-200 bg-emerald-50 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                                >
                                  <Link href={`/casework/follow-ups/${link.followUpId}`}>
                                    عرض المتابعة
                                  </Link>
                                </Button>
                              ) : (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={busy}
                                  onClick={() =>
                                    setPendingAction({
                                      kind: 'followup',
                                      ruleId: f.ruleId,
                                      studentId: student.studentId,
                                      studentName: student.nameAr,
                                      diagnosisTitle: f.diagnosis.titleAr,
                                    })
                                  }
                                  className="h-7 rounded-lg text-[11px]"
                                >
                                  متابعة
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={pendingAction !== null}
        onOpenChange={(open) => !open && setPendingAction(null)}
        title={pendingAction?.kind === 'interview' ? 'تأكيد برمجة مقابلة' : 'تأكيد فتح متابعة'}
        description={
          pendingAction
            ? pendingAction.kind === 'interview'
              ? `سيتم برمجة مقابلة فردية للتلميذ ${pendingAction.studentName} بخصوص «${pendingAction.diagnosisTitle}».`
              : `سيتم فتح بطاقة متابعة للتلميذ ${pendingAction.studentName} بخصوص «${pendingAction.diagnosisTitle}».`
            : ''
        }
        confirmLabel={pendingAction?.kind === 'interview' ? 'برمجة مقابلة' : 'فتح متابعة'}
        busy={busy}
        onConfirm={() => {
          if (!pendingAction) return;
          const act = pendingAction;
          setPendingAction(null);
          if (act.kind === 'interview') {
            onPlanInterview(act.ruleId, act.studentId);
          } else {
            onOpenFollowUp(act.ruleId, act.studentId);
          }
        }}
      />
    </div>
  );
}
