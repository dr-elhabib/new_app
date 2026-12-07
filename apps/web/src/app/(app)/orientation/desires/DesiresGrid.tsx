'use client';

import { Fragment } from 'react';
import { Check, History } from 'lucide-react';
import type { DesireChangeView, OrientationOptionView, StudentDesireView } from '@oriachad/shared';
import { DesireHistoryTimeline } from '@/components/orientation/DesireHistoryTimeline';
import { cn } from '@/lib/utils';

interface DesiresGridProps {
  students: StudentDesireView[];
  totalStudents: number;
  allowedOptions: OrientationOptionView[];
  draftWishes: Record<number, number[]>;
  onWishChange: (studentId: number, rankIndex: number, optionId: number | null) => void;
  savedWishes?: Record<number, number[]>;
  reasons?: Record<number, string>;
  onReasonChange?: (studentId: number, reason: string) => void;
  historyByStudent?: Record<number, DesireChangeView[]>;
  loadingHistoryId?: number | null;
  openHistoryId?: number | null;
  onToggleHistory?: (studentId: number) => void;
}

export function DesiresGrid({
  students,
  totalStudents,
  allowedOptions,
  draftWishes,
  onWishChange,
  savedWishes,
  reasons,
  onReasonChange,
  historyByStudent,
  loadingHistoryId,
  openHistoryId,
  onToggleHistory,
}: DesiresGridProps) {
  const rankCount = Math.max(1, Math.min(6, allowedOptions.length));
  const ranks = Array.from({ length: rankCount }, (_, i) => i + 1);
  const optionNameById: Record<number, string> = {};
  for (const opt of allowedOptions) {
    optionNameById[opt.id] = opt.nameAr;
  }

  if (totalStudents === 0) {
    return (
      <div className="p-8 text-center text-sm text-slate-500">
        لا يوجد تلاميذ نشطون في هذا القسم.
      </div>
    );
  }

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-start text-sm">
          <thead>
            <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-semibold text-slate-600">
              <th className="w-12 px-4 py-3 text-start">#</th>
              <th className="min-w-[180px] px-4 py-3 text-start">التلميذ</th>
              {ranks.map((rank) => (
                <th key={rank} className="px-3 py-3 text-start">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className={cn(
                        'inline-flex size-5 items-center justify-center rounded-full text-[11px] font-bold tabular-nums',
                        rank === 1
                          ? 'bg-[#1E293B] text-white'
                          : 'bg-slate-200/80 text-slate-700',
                      )}
                    >
                      {rank}
                    </span>
                    <span>{rank === 1 ? 'الرغبة 1 (الأساسية)' : `الرغبة ${rank}`}</span>
                  </span>
                </th>
              ))}
              <th className="w-16 px-4 py-3 text-center">الحالة</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {students.length === 0 ? (
              <tr>
                <td colSpan={ranks.length + 3} className="px-4 py-8 text-center text-xs text-slate-500">
                  لا يوجد تلاميذ مطابقون للبحث أو التصفية.
                </td>
              </tr>
            ) : (
              students.map((student, idx) => {
                const selected = draftWishes[student.studentId] ?? [];
                const isFilled = Boolean(selected[0] && selected[0] > 0);
                const hadSavedWishes = (savedWishes?.[student.studentId]?.length ?? 0) > 0;
                const isHistoryOpen = openHistoryId === student.studentId;
                return (
                  <Fragment key={student.studentId}>
                    <tr className="transition-colors hover:bg-slate-50/60">
                      <td className="px-4 py-2.5 text-xs tabular-nums text-slate-400">{idx + 1}</td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2">
                              <span
                                aria-hidden="true"
                                className={cn(
                                  'size-1.5 rounded-full',
                                  isFilled ? 'bg-emerald-500' : 'bg-slate-300',
                                )}
                              />
                              <span>{student.studentNameAr}</span>
                            </span>
                            {onToggleHistory && (
                              <button
                                type="button"
                                onClick={() => onToggleHistory(student.studentId)}
                                aria-expanded={isHistoryOpen}
                                aria-label={`سجل الرغبات - ${student.studentNameAr}`}
                                className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                              >
                                <History className="size-3" aria-hidden="true" />
                                <span>السجل</span>
                              </button>
                            )}
                          </div>
                          {hadSavedWishes && onReasonChange && (
                            <input
                              type="text"
                              maxLength={500}
                              value={reasons?.[student.studentId] ?? ''}
                              onChange={(e) => onReasonChange(student.studentId, e.target.value)}
                              placeholder="سبب التغيير (اختياري)..."
                              aria-label={`سبب التغيير - ${student.studentNameAr}`}
                              className="h-7 w-full rounded-lg border border-slate-200 bg-white px-2 text-[11px] text-slate-700 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200"
                            />
                          )}
                        </div>
                      </td>
                      {ranks.map((rank, rIdx) => {
                        const currentVal = selected[rIdx] ?? '';
                        const usedElsewhere = new Set(
                          selected.filter((id, i) => i !== rIdx && id > 0),
                        );
                        const prevMissing = rIdx > 0 && !selected[rIdx - 1] && !currentVal;

                        return (
                          <td key={rank} className="px-3 py-2">
                            <select
                              aria-label={`${student.studentNameAr} - الرغبة ${rank}`}
                              value={currentVal}
                              disabled={prevMissing}
                              onChange={(e) => {
                                const val = e.target.value;
                                onWishChange(student.studentId, rIdx, val ? Number(val) : null);
                              }}
                              className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200 disabled:bg-slate-50 disabled:text-slate-400"
                            >
                              <option value="">— اختر —</option>
                              {allowedOptions.map((opt) => (
                                <option
                                  key={opt.id}
                                  value={opt.id}
                                  disabled={usedElsewhere.has(opt.id)}
                                >
                                  {opt.nameAr}
                                </option>
                              ))}
                            </select>
                          </td>
                        );
                      })}
                      <td className="px-4 py-2.5 text-center">
                        {isFilled ? (
                          <span
                            aria-label="مكتملة"
                            className="inline-flex size-6 items-center justify-center rounded-full bg-emerald-50 text-emerald-600"
                          >
                            <Check className="size-3.5" aria-hidden="true" />
                          </span>
                        ) : (
                          <span aria-label="ناقصة" className="text-xs text-slate-300">
                            —
                          </span>
                        )}
                      </td>
                    </tr>
                    {isHistoryOpen && (
                      <tr className="bg-slate-50/70">
                        <td colSpan={ranks.length + 3} className="px-6 py-3">
                          {loadingHistoryId === student.studentId ? (
                            <p className="text-xs text-slate-500">جارٍ تحميل السجل...</p>
                          ) : (historyByStudent?.[student.studentId]?.length ?? 0) === 0 ? (
                            <p className="text-xs text-slate-500">لا توجد تغييرات مسجلة بعد.</p>
                          ) : (
                            <DesireHistoryTimeline
                              changes={historyByStudent?.[student.studentId] ?? []}
                              optionNameById={optionNameById}
                            />
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5 text-[11px] text-slate-500">
        <span>
          عرض {students.length} من أصل {totalStudents} تلميذاً في القسم
        </span>
        <span>تُفتح الرغبة 2 و 3 تلقائياً بعد اختيار الرغبة الأولى، مع منع تكرار نفس الشعبة</span>
      </div>
    </div>
  );
}
