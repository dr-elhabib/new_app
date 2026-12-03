'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp, GitCompareArrows } from 'lucide-react';
import { formatLevelAr, type TermYearOverYearView } from '@oriachad/shared';
import { ListPage } from '@/components/list-page';
import { cn } from '@/lib/utils';

const fmt = (v: number | null) => (v === null ? '—' : v.toFixed(2));
const pct = (v: number | null) => (v === null ? '—' : `${v.toFixed(1)}%`);
const fmtDelta = (v: number | null) => (v === null ? '—' : v > 0 ? `+${v.toFixed(2)}` : v.toFixed(2));

function deltaTone(v: number | null): string {
  if (v === null) return 'text-slate-500';
  if (v > 0) return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  if (v < 0) return 'border-rose-200 bg-rose-50 text-rose-700';
  return 'border-slate-200 bg-slate-50 text-slate-700';
}

/** Compares the current term's average and pass rate against the same term last year, filtered by level. */
export function YearOverYearCard({
  yoy,
  levelFilter = 'ALL',
}: {
  yoy: TermYearOverYearView;
  levelFilter?: string;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const rows =
    levelFilter === 'ALL'
      ? [{ levelCode: 'المؤسسة', ...yoy.establishment }, ...yoy.levels]
      : yoy.levels.filter((l) => l.levelCode === levelFilter);
  if (rows.length === 0) return null;

  return (
    <ListPage.Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700">
            <GitCompareArrows className="size-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              المقارنة مع السنة الماضية ({yoy.previousYearLabel})
            </h2>
            <p className="text-[11px] text-slate-500">تطور المعدلات ونسب النجاح مقارنة بنفس الفصل من الموسم السابق</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
        >
          <span>{collapsed ? 'عرض' : 'إخفاء'}</span>
          {collapsed ? (
            <ChevronDown className="size-3.5" aria-hidden="true" />
          ) : (
            <ChevronUp className="size-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {!collapsed && (
        <div className="mt-3 overflow-x-auto border-t border-slate-100 pt-2">
          <table className="w-full text-start text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pe-3 text-start font-semibold">المستوى</th>
                <th className="py-2 pe-3 text-start font-semibold">المعدل الحالي</th>
                <th className="py-2 pe-3 text-start font-semibold">المعدل السابق</th>
                <th className="py-2 pe-3 text-start font-semibold">الفرق</th>
                <th className="py-2 pe-3 text-start font-semibold">النجاح الحالي</th>
                <th className="py-2 pe-3 text-start font-semibold">النجاح السابق</th>
                <th className="py-2 text-start font-semibold">الفرق</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.levelCode}>
                  <td className="py-2 pe-3 font-semibold text-slate-800">
                    {r.levelCode === 'المؤسسة' ? 'المؤسسة (الإجمالي)' : formatLevelAr(r.levelCode)}
                  </td>
                  <td className="py-2 pe-3 font-semibold tabular-nums">{fmt(r.currentAverage)}</td>
                  <td className="py-2 pe-3 text-slate-500 tabular-nums">{fmt(r.previousAverage)}</td>
                  <td className="py-2 pe-3">
                    {r.averageDelta === null ? (
                      '—'
                    ) : (
                      <span className={cn('inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums', deltaTone(r.averageDelta))}>
                        {fmtDelta(r.averageDelta)}
                      </span>
                    )}
                  </td>
                  <td className="py-2 pe-3 font-semibold text-emerald-700 tabular-nums">{pct(r.currentPassRate)}</td>
                  <td className="py-2 pe-3 text-slate-500 tabular-nums">{pct(r.previousPassRate)}</td>
                  <td className="py-2">
                    {r.passRateDelta === null ? (
                      '—'
                    ) : (
                      <span className={cn('inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums', deltaTone(r.passRateDelta))}>
                        {`${fmtDelta(r.passRateDelta)}%`}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </ListPage.Card>
  );
}
