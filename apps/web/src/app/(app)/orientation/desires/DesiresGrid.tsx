'use client';

import type { OrientationOptionView, StudentDesireView } from '@oriachad/shared';

interface DesiresGridProps {
  students: StudentDesireView[];
  allowedOptions: OrientationOptionView[];
  draftWishes: Record<number, number[]>;
  onWishChange: (studentId: number, rankIndex: number, optionId: number | null) => void;
}

export function DesiresGrid({
  students,
  allowedOptions,
  draftWishes,
  onWishChange,
}: DesiresGridProps) {
  const rankCount = Math.max(1, Math.min(6, allowedOptions.length));
  const ranks = Array.from({ length: rankCount }, (_, i) => i + 1);

  if (students.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        لا يوجد تلاميذ نشطون في هذا القسم.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full min-w-[640px] border-collapse text-start text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
            <th className="px-4 py-3 text-start font-semibold">#</th>
            <th className="px-4 py-3 text-start font-semibold">التلميذ</th>
            {ranks.map((rank) => (
              <th key={rank} className="px-3 py-3 text-start font-semibold">
                الرغبة {rank}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {students.map((student, idx) => {
            const selected = draftWishes[student.studentId] ?? [];
            return (
              <tr key={student.studentId} className="hover:bg-slate-50/60">
                <td className="px-4 py-2.5 text-slate-500">{idx + 1}</td>
                <td className="px-4 py-2.5 font-medium text-slate-900">
                  {student.studentNameAr}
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
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-800 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100 disabled:text-slate-400"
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
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
