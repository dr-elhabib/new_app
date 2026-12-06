'use client';

import { Check } from 'lucide-react';
import type { OrientationOptionView, StudentDesireView } from '@oriachad/shared';
import { cn } from '@/lib/utils';

interface DesiresGridProps {
  students: StudentDesireView[];
  totalStudents: number;
  allowedOptions: OrientationOptionView[];
  draftWishes: Record<number, number[]>;
  onWishChange: (studentId: number, rankIndex: number, optionId: number | null) => void;
}

export function DesiresGrid({
  students,
  totalStudents,
  allowedOptions,
  draftWishes,
  onWishChange,
}: DesiresGridProps) {
  const rankCount = Math.max(1, Math.min(6, allowedOptions.length));
  const ranks = Array.from({ length: rankCount }, (_, i) => i + 1);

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
                return (
                  <tr key={student.studentId} className="transition-colors hover:bg-slate-50/60">
                    <td className="px-4 py-2.5 text-xs tabular-nums text-slate-400">{idx + 1}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">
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
