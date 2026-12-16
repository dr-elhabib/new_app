'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  type Finding,
  formatClassCodeAr,
  PROGRESSIVE_COMPATIBILITY_AR,
  PROGRESSIVE_STATION_AR,
  type OrientationStation,
  PROGRESSIVE_PLACEMENT_OUTCOME_AR,
  PROGRESSIVE_STATUS_AR,
  type ProgressiveStudentRow,
} from '@oriachad/shared';
import { DesireHistoryTimeline } from '@/components/orientation/DesireHistoryTimeline';
import { formatAverageAr, formatDeltaAr } from '@/lib/dashboard-format';
import { cn } from '@/lib/utils';
import { buildCounselorHints, generalAverageDelta } from './counselor-hints';

interface ProgressiveTrajectoryDrawerProps {
  station: OrientationStation;
  student: ProgressiveStudentRow | null;
  findings: Finding[];
  initialNote: string;
  readOnly: boolean;
  onClose: () => void;
  onSaveNote: (studentId: number, noteAr: string) => void;
}

export function ProgressiveTrajectoryDrawer({
  station,
  student,
  findings,
  initialNote,
  readOnly,
  onClose,
  onSaveNote,
}: ProgressiveTrajectoryDrawerProps) {
  const [note, setNote] = useState(initialNote);

  useEffect(() => {
    setNote(initialNote);
  }, [initialNote, student?.studentId]);

  if (!student) return null;

  const optionNameById: Record<number, string> = {};
  for (const w of student.current.wishes) optionNameById[w.optionId] = w.optionNameAr;
  for (const w of student.previous?.wishes ?? []) optionNameById[w.optionId] = w.optionNameAr;

  const studentFindings = findings.filter(
    (f) => f.target.kind === 'STUDENT' && Number(f.target.id) === student.studentId,
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`مسار التلميذ ${student.nameAr}`}
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
    >
      <div className="h-full w-full max-w-2xl overflow-y-auto bg-white p-5 shadow-xl space-y-5 text-start">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">{student.nameAr}</h3>
            <p className="text-xs text-slate-500">
              {formatClassCodeAr(student.classCode)} · {PROGRESSIVE_STATION_AR[station]}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        {/* Counselor summary */}
        {(() => {
          const avgDelta = generalAverageDelta(student);
          const hints = buildCounselorHints(student);
          return (
            <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <h4 className="font-bold text-slate-900">ملخص استشاري للمقابلة</h4>
                <span className="tabular-nums text-slate-700">
                  المعدل العام:{' '}
                  <strong>{formatAverageAr(student.current.generalAverage)}</strong>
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
              </div>
              {hints.length > 0 ? (
                <ul className="space-y-1 text-xs">
                  {hints.map((h) => (
                    <li
                      key={h.labelAr}
                      className={cn(
                        'rounded-lg border px-2.5 py-1.5',
                        h.tone === 'rose' && 'border-rose-200 bg-rose-50 text-rose-800',
                        h.tone === 'amber' && 'border-amber-200 bg-amber-50 text-amber-800',
                        h.tone === 'sky' && 'border-sky-200 bg-sky-50 text-sky-800',
                      )}
                    >
                      {h.labelAr}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-600">
                  المسار مستقر ولا توجد مؤشرات تتطلب تدخلاً عاجلاً.
                </p>
              )}
            </section>
          );
        })()}

        {/* Wishes & change timeline */}
        <section className="space-y-2">
          <h4 className="text-xs font-bold text-slate-700">الرغبات وسجل التغييرات</h4>
          {student.wishChanges.length > 0 && (
            <DesireHistoryTimeline
              changes={student.wishChanges}
              optionNameById={optionNameById}
            />
          )}
          {student.laterWishChanges.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 space-y-1.5">
              <p className="text-[11px] font-semibold text-amber-800">
                تغييرات بعد {PROGRESSIVE_STATION_AR[station]}
              </p>
              <DesireHistoryTimeline
                changes={student.laterWishChanges}
                optionNameById={optionNameById}
              />
            </div>
          )}
        </section>

        {/* Profiles per wish */}
        <section className="space-y-2">
          <h4 className="text-xs font-bold text-slate-700">الملمح حسب الرغبة</h4>
          {student.current.wishes.length === 0 ? (
            <p className="text-xs text-slate-500">لا توجد رغبات مسجلة.</p>
          ) : (
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-1.5 text-start">الرغبة</th>
                  {station === 'T1T2' && <th className="py-1.5 text-start">ف1</th>}
                  <th className="py-1.5 text-start">الحالي</th>
                  {station === 'T1T2' && <th className="py-1.5 text-start">التطور</th>}
                  <th className="py-1.5 text-start">العتبة</th>
                  <th className="py-1.5 text-start">التوافق</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {student.current.wishes.map((w) => {
                  const prevProf = student.previous?.profileAverages[w.optionId] ?? null;
                  const delta = student.metrics.wishProfileDeltas[w.rank] ?? null;
                  const belowSubjects = w.belowThresholdSubjects ?? [];
                  const missingSubjects = w.missingSubjects ?? [];
                  return (
                    <tr key={w.rank}>
                      <td className="py-1.5 font-medium">
                        ر{w.rank}. {w.optionNameAr}
                      </td>
                      {station === 'T1T2' && (
                        <td className="py-1.5 tabular-nums">{formatAverageAr(prevProf)}</td>
                      )}
                      <td className="py-1.5 tabular-nums">{formatAverageAr(w.profileAverage)}</td>
                      {station === 'T1T2' && (
                        <td className="py-1.5 tabular-nums font-semibold">
                          {formatDeltaAr(delta)}
                        </td>
                      )}
                      <td className="py-1.5 tabular-nums">{formatAverageAr(w.threshold)}</td>
                      <td className="py-1.5">
                        {w.compatibility ? (
                          <div className="flex flex-col gap-0.5">
                            <span
                              className={cn(
                                'inline-flex w-fit rounded-md border px-1.5 py-0.5 text-[10px] font-semibold',
                                w.compatibility === 'FULL' && 'border-emerald-200 bg-emerald-50 text-emerald-700',
                                w.compatibility === 'PARTIAL' && 'border-amber-200 bg-amber-50 text-amber-800',
                                w.compatibility === 'NONE' && 'border-rose-200 bg-rose-50 text-rose-700',
                              )}
                            >
                              {PROGRESSIVE_COMPATIBILITY_AR[w.compatibility]}
                            </span>
                            {belowSubjects.length > 0 && (
                              <span className="text-[10px] text-amber-700">
                                دون العتبة: {belowSubjects.map((b) => `${b.subjectNameAr} (${b.mark ?? '—'}/${b.threshold})`).join('، ')}
                              </span>
                            )}
                          </div>
                        ) : w.optionType === 'STREAM' && missingSubjects.length > 0 ? (
                          <div className="flex flex-col gap-0.5">
                            <span className="inline-flex w-fit rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                              نقاط ناقصة
                            </span>
                            <span className="text-[10px] text-slate-500">
                              {missingSubjects.join('، ')}
                            </span>
                          </div>
                        ) : w.optionType === 'STREAM' && w.profileAverage === null ? (
                          <span className="inline-flex w-fit rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                            ملمح غير مضبوط
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>

        {/* Proposal & placement */}
        <section className="space-y-1.5 text-xs">
          <h4 className="font-bold text-slate-700">الاقتراح والتوزيع</h4>
          {student.previous && (
            <p className="text-slate-600">
              ف1: {PROGRESSIVE_STATUS_AR[student.previous.status]} ·{' '}
              {student.previous.proposedOptionNameAr ?? 'بلا اقتراح'} ·{' '}
              {student.previous.placedOptionNameAr ??
                PROGRESSIVE_PLACEMENT_OUTCOME_AR[student.previous.placementOutcome]}
            </p>
          )}
          <p className="text-slate-900 font-medium">
            الحالي: {PROGRESSIVE_STATUS_AR[student.current.status]} ·{' '}
            {student.current.proposedOptionNameAr ?? 'بلا اقتراح'} ·{' '}
            {student.current.placedOptionNameAr ??
              PROGRESSIVE_PLACEMENT_OUTCOME_AR[student.current.placementOutcome]}
          </p>
        </section>

        {/* Findings */}
        {studentFindings.length > 0 && (
          <section className="space-y-1.5">
            <h4 className="text-xs font-bold text-slate-700">المؤشرات</h4>
            <ul className="space-y-1 text-xs">
              {studentFindings.map((f, idx) => (
                <li key={`${f.ruleId}-${idx}`} className="rounded-lg bg-slate-50 px-3 py-1.5">
                  <span className="font-semibold">{f.diagnosis.titleAr}:</span> {f.whyAr}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Adviser note */}
        <section className="space-y-1.5">
          <label htmlFor="progressive-note" className="block text-xs font-bold text-slate-700">
            ملاحظة المستشار
          </label>
          <textarea
            id="progressive-note"
            rows={3}
            maxLength={2000}
            disabled={readOnly}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => {
              if (!readOnly && note.trim() !== initialNote.trim()) {
                onSaveNote(student.studentId, note.trim());
              }
            }}
            placeholder="أضف ملاحظة حول مسار التلميذ..."
            className="w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-800 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200 disabled:bg-slate-50"
          />
        </section>
      </div>
    </div>
  );
}
