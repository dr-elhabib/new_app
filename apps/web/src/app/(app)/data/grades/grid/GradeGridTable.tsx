'use client';

import { useRef } from 'react';
import Link from 'next/link';
import type { GradeGrid } from '@oriachad/shared';
import { OdooAvatar } from '@/components/odoo/widgets';
import { cn } from '@/lib/utils';
import { AverageCell } from './AverageCell';
import type { GradeEdits } from './use-grade-edits';

/** The editable grade sheet: one row per student, one input per subject, and the official average. */
export function GradeGridTable({
  grid,
  edits,
  classAverage,
}: {
  grid: GradeGrid;
  edits: GradeEdits;
  classAverage: number | null;
}) {
  const inputRefs = useRef<Map<string, HTMLInputElement>>(new Map());

  /** Enter / ↓ and ↑ move to the same subject of the next / previous student. */
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, rowIndex: number, subIndex: number) => {
    const step = e.key === 'Enter' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (step === 0) return;
    e.preventDefault();
    const target = inputRefs.current.get(`${rowIndex + step}-${subIndex}`);
    target?.focus();
    target?.select();
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-start text-xs">
        <thead className="border-b border-slate-200/80 bg-slate-50/70 text-slate-600">
          <tr>
            <th className="sticky start-0 z-20 bg-slate-50 px-3 py-2.5 text-start font-bold text-slate-700 border-e border-slate-200 whitespace-nowrap min-w-[150px]">
              التلميذ
            </th>

            {grid.subjects.map((sub) => (
              <th
                key={sub.code}
                className="px-1.5 py-2 text-center border-e border-slate-200/50 min-w-[54px]"
              >
                <div className="font-bold text-slate-800 text-[11px] leading-tight">
                  {sub.nameAr}
                </div>
                <div className="text-[10px] text-slate-400 font-normal mt-0.5 tabular-nums">
                  م: {sub.coefficient ?? 1}
                </div>
              </th>
            ))}

            <th className="px-2 py-2 text-center font-bold text-slate-700 whitespace-nowrap min-w-[72px]">
              <div>المعدل</div>
              <div className="text-[10px] text-slate-400 font-normal mt-0.5">الفصلي</div>
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100 bg-white">
          {grid.rows.map((row, rIdx) => {
            const resolved = edits.resolvedAverage(row, grid.subjects);
            return (
              <tr key={row.studentId} className="hover:bg-slate-50/60 transition-colors">
                <td className="sticky start-0 z-10 bg-white hover:bg-slate-50/60 px-3 py-1.5 text-start font-bold text-slate-800 border-e border-slate-200 whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <OdooAvatar name={row.fullName} size="sm" />
                    <Link
                      href={`/data/students/${row.studentId}`}
                      className="hover:text-primary transition-colors text-xs font-bold text-slate-900 truncate max-w-[140px]"
                      title={row.fullName}
                    >
                      {row.fullName}
                    </Link>
                  </div>
                </td>

                {grid.subjects.map((sub, sIdx) => {
                  const val = edits.cellValue(row, sub.code);
                  const isDirty = edits.isCellDirty(row.studentId, sub.code);
                  const num = val === '' || val === 'غ' ? null : Number(val.replace(',', '.'));
                  const isFailing = num !== null && !Number.isNaN(num) && num < 10;

                  return (
                    <td
                      key={sub.code}
                      className="p-1 text-center border-e border-slate-200/40"
                    >
                      <input
                        ref={(el) => {
                          if (el) inputRefs.current.set(`${rIdx}-${sIdx}`, el);
                          else inputRefs.current.delete(`${rIdx}-${sIdx}`);
                        }}
                        type="text"
                        inputMode="decimal"
                        aria-label={`علامة ${row.fullName} في ${sub.nameAr}`}
                        value={val}
                        placeholder="--"
                        onKeyDown={(e) => handleKeyDown(e, rIdx, sIdx)}
                        onChange={(e) =>
                          edits.onCellChange(row.studentId, sub.code, e.target.value)
                        }
                        onBlur={() => edits.onCellBlur(row.studentId, sub.code)}
                        className={cn(
                          'w-11 h-7 text-center text-xs font-semibold rounded-md transition-colors focus:bg-white focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-0',
                          isDirty
                            ? 'bg-amber-50 text-amber-900 border border-amber-300 font-bold focus-visible:ring-amber-400'
                            : val === 'غ'
                              ? 'bg-rose-50 text-rose-700 font-bold border border-rose-200 focus-visible:ring-rose-300'
                              : isFailing
                                ? 'bg-rose-50/70 text-rose-600 font-semibold border border-rose-200/90 focus-visible:ring-rose-300'
                                : val === ''
                                  ? 'bg-transparent text-slate-300 border border-transparent hover:border-slate-200 focus-visible:border-brand focus-visible:ring-brand/15'
                                  : 'bg-transparent text-slate-800 font-semibold border border-transparent hover:border-slate-200 focus-visible:border-brand focus-visible:ring-brand/15',
                        )}
                      />
                    </td>
                  );
                })}

                <AverageCell
                  studentName={row.fullName}
                  inputValue={edits.averageInput(row)}
                  isDirty={edits.isAverageDirty(row.studentId)}
                  resolved={resolved}
                  missingSubjectNames={resolved.computed.missingSubjects.map(
                    (code) => grid.subjects.find((sub) => sub.code === code)?.nameAr ?? code,
                  )}
                  onChange={(value) => edits.onAverageChange(row.studentId, value)}
                  onBlur={() => edits.onAverageBlur(row.studentId)}
                />
              </tr>
            );
          })}
        </tbody>

        <tfoot className="border-t border-slate-200 bg-slate-50/90 font-bold text-xs text-slate-800">
          <tr>
            <td className="sticky start-0 z-10 bg-slate-50/90 px-3 py-2.5 text-start border-e border-slate-200 whitespace-nowrap">
              معدل القسم
            </td>

            {grid.subjects.map((sub) => {
              const subAvg = edits.subjectAverage(grid.rows, sub.code);
              const isSubFailing = subAvg !== null && subAvg < 10;
              return (
                <td
                  key={sub.code}
                  className={cn(
                    'px-1.5 py-2.5 text-center tabular-nums whitespace-nowrap border-e border-slate-200/40',
                    isSubFailing ? 'text-rose-600' : 'text-slate-800',
                  )}
                >
                  {subAvg !== null ? subAvg.toFixed(2) : '--'}
                </td>
              );
            })}

            <td className="px-2 py-2.5 text-center tabular-nums whitespace-nowrap font-bold text-slate-900">
              {classAverage !== null ? classAverage.toFixed(2) : '--'}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
