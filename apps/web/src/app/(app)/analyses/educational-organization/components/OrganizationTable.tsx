'use client';

import { useState } from 'react';
import { formatLevelAr, type OrganizationResult, type OrganizationRowResult } from '@oriachad/shared';

type SubTab = 'levels' | 'streams';

export function OrganizationTable({
  result,
  previous,
  onOpenRow,
}: {
  result: OrganizationResult;
  previous?: OrganizationResult;
  onOpenRow: (row: OrganizationRowResult) => void;
}) {
  const isSecondary = result.rows.some((r) => r.row.streamCode !== null);
  const [subTab, setSubTab] = useState<SubTab>(isSecondary ? 'streams' : 'levels');
  const prevMap = previous
    ? new Map(previous.rows.map((r) => [r.row.key, r]))
    : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-rose-500" aria-hidden="true" />
            عجز
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-amber-500" aria-hidden="true" />
            فائض
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-emerald-500" aria-hidden="true" />
            كافٍ
          </span>
        </div>

        {isSecondary && (
          <div className="flex items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setSubTab('levels')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                subTab === 'levels' ? 'bg-[#1E293B] text-white' : 'text-slate-600'
              }`}
            >
              المستويات
            </button>
            <button
              type="button"
              onClick={() => setSubTab('streams')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                subTab === 'streams' ? 'bg-[#1E293B] text-white' : 'text-slate-600'
              }`}
            >
              الشعب والتخصصات
            </button>
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-start text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
              <th className="px-2 py-2 text-start font-semibold">المستوى / الشعبة</th>
              <th className="px-2 py-2 text-start font-semibold">المسجلون</th>
              <th className="px-2 py-2 text-start font-semibold">ناجح</th>
              <th className="px-2 py-2 text-start font-semibold">معيد</th>
              <th className="px-2 py-2 text-start font-semibold">متسرب</th>
              <th className="px-2 py-2 text-start font-semibold">غير مصنَّف</th>
              <th className="px-2 py-2 text-start font-semibold">مغادرون بالنجاح</th>
              <th className="px-2 py-2 text-start font-semibold">من الأدنى</th>
              <th className="px-2 py-2 text-start font-semibold">وافدون</th>
              <th className="px-2 py-2 text-start font-semibold">محوَّلون</th>
              <th className="px-2 py-2 text-start font-bold">تعداد السنة القادمة</th>
              <th className="px-2 py-2 text-start font-bold">الأفواج اللازمة</th>
              <th className="px-2 py-2 text-start font-semibold">متوسط الفوج</th>
              <th className="px-2 py-2 text-start font-semibold">الحالية</th>
              <th className="px-2 py-2 text-start font-semibold">المعتمدة</th>
              <th className="px-2 py-2 text-start font-semibold">عجز / فائض</th>
              <th className="px-2 py-2 text-start font-bold">أفواج جديدة مقترحة</th>
              {prevMap && <th className="px-2 py-2 text-start font-semibold">الفرق</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {result.levels.map((lvl) => {
              const lvlRows = result.rows.filter((r) => r.row.levelCode === lvl.levelCode);
              return (
                <FragmentLevel
                  key={lvl.levelCode}
                  lvl={lvl}
                  lvlRows={subTab === 'levels' && isSecondary ? [] : lvlRows}
                  prevMap={prevMap}
                  onOpenRow={onOpenRow}
                />
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FragmentLevel({
  lvl,
  lvlRows,
  prevMap,
  onOpenRow,
}: {
  lvl: OrganizationResult['levels'][number];
  lvlRows: OrganizationRowResult[];
  prevMap: Map<string, OrganizationRowResult> | null;
  onOpenRow: (row: OrganizationRowResult) => void;
}) {
  return (
    <>
      <tr
        data-testid={`org-level-${lvl.levelCode}`}
        className="bg-slate-50/90 font-semibold text-slate-900"
      >
        <td className="px-2 py-2">{formatLevelAr(lvl.levelCode)}</td>
        <td className="px-2 py-2 tabular-nums">{lvl.counts.registered}</td>
        <td className="px-2 py-2 tabular-nums">{lvl.counts.pass}</td>
        <td className="px-2 py-2 tabular-nums">{lvl.counts.repeat}</td>
        <td className="px-2 py-2 tabular-nums">{lvl.counts.leave}</td>
        <td className="px-2 py-2 tabular-nums">{lvl.counts.unknown}</td>
        <td className="px-2 py-2 tabular-nums">{lvl.counts.leavingWithPass}</td>
        <td className="px-2 py-2 tabular-nums">{lvl.counts.fromBelow}</td>
        <td className="px-2 py-2 tabular-nums">{lvl.counts.arrivals}</td>
        <td className="px-2 py-2 tabular-nums">{lvl.counts.transfersOut}</td>
        <td className="px-2 py-2 font-bold tabular-nums">{lvl.counts.headcount}</td>
        <td className="px-2 py-2 font-bold tabular-nums">{lvl.groups.groupsNeeded}</td>
        <td className="px-2 py-2 tabular-nums">
          {lvl.groups.groupsNeeded > 0
            ? (lvl.counts.headcount / lvl.groups.groupsNeeded).toFixed(1)
            : '—'}
        </td>
        <td className="px-2 py-2 tabular-nums">{lvl.groups.currentGroups}</td>
        <td className="px-2 py-2 tabular-nums">{lvl.groups.approvedGroups}</td>
        <td className="px-2 py-2 tabular-nums">
          {lvl.groups.groupsNeeded - lvl.groups.approvedGroups}
        </td>
        <td className="px-2 py-2 font-bold tabular-nums">{lvl.groups.keptNew}</td>
        {prevMap && <td className="px-2 py-2 tabular-nums">—</td>}
      </tr>

      {lvlRows.map((r) => {
        const tone =
          r.groups.proposedNew > 0
            ? 'bg-rose-50/60 hover:bg-rose-50'
            : r.groups.difference < 0
              ? 'bg-amber-50/40 hover:bg-amber-50'
              : 'hover:bg-slate-50';
        const prev = prevMap?.get(r.row.key);
        const delta = prev ? r.counts.headcount - prev.counts.headcount : 0;

        return (
          <tr
            key={r.row.key}
            data-testid={`org-row-${r.row.key}`}
            onClick={() => onOpenRow(r)}
            className={`cursor-pointer transition-colors ${tone}`}
          >
            <td className="px-2 py-2 ps-5 font-medium text-slate-800">
              {r.row.labelAr}
              {r.cellOverridden && (
                <span className="ms-1.5 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800">
                  يدوي
                </span>
              )}
            </td>
            <td className="px-2 py-2 tabular-nums">{r.counts.registered}</td>
            <td className="px-2 py-2 tabular-nums">{r.counts.pass}</td>
            <td className="px-2 py-2 tabular-nums">{r.counts.repeat}</td>
            <td className="px-2 py-2 tabular-nums">{r.counts.leave}</td>
            <td className="px-2 py-2 tabular-nums">{r.counts.unknown}</td>
            <td className="px-2 py-2 tabular-nums">{r.counts.leavingWithPass}</td>
            <td className="px-2 py-2 tabular-nums">{r.counts.fromBelow}</td>
            <td className="px-2 py-2 tabular-nums">{r.counts.arrivals}</td>
            <td className="px-2 py-2 tabular-nums">{r.counts.transfersOut}</td>
            <td className="px-2 py-2 font-bold tabular-nums">{r.counts.headcount}</td>
            <td className="px-2 py-2 font-bold tabular-nums">{r.groups.groupsNeeded}</td>
            <td className="px-2 py-2 tabular-nums">
              {r.groups.averagePerGroup !== null ? r.groups.averagePerGroup.toFixed(1) : '—'}
            </td>
            <td className="px-2 py-2 tabular-nums">{r.groups.currentGroups}</td>
            <td className="px-2 py-2 tabular-nums">{r.groups.approvedGroups}</td>
            <td className="px-2 py-2 tabular-nums">{r.groups.difference}</td>
            <td className="px-2 py-2 font-bold tabular-nums">{r.groups.keptNew}</td>
            {prevMap && (
              <td className="px-2 py-2 tabular-nums">
                {delta > 0 ? `+${delta}` : delta}
              </td>
            )}
          </tr>
        );
      })}
    </>
  );
}
