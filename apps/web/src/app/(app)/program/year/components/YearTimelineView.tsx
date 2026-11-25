'use client';

import { Fragment, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronLeft } from 'lucide-react';
import {
  type ProgramItemView,
  type SchoolTermView,
  type SchoolYearDto,
  schoolWeekOf,
  type TermType,
  todayInAlgiers,
  type UpdateProgramItemInput,
} from '@oriachad/shared';
import {
  addDays,
  type BarTone,
  CATEGORY_BADGE_STYLES,
  computeBarPercent,
  getBarTone,
  groupItemsByTerm,
  itemProgressPct,
  MONTHS_AR,
  type TimelineDrag,
  type TimelineMonth,
  type TimelineTerm,
  type TimelineWeek,
} from './year-program-helpers';

const DOT_TONES: Record<BarTone, string> = {
  overdue: 'bg-rose-500',
  inProgress: 'bg-blue-500',
  done: 'bg-emerald-500',
  planned: 'bg-slate-400',
};

const BAR_TRACK_TONES: Record<BarTone, string> = {
  overdue: 'bg-rose-100 border-rose-300 text-rose-950',
  inProgress: 'bg-blue-100 border-blue-300 text-blue-950',
  done: 'bg-emerald-100 border-emerald-300 text-emerald-950',
  planned: 'bg-slate-100 border-slate-300 text-slate-900',
};

const BAR_FILL_TONES: Record<BarTone, string> = {
  overdue: 'bg-rose-500',
  inProgress: 'bg-blue-600',
  done: 'bg-emerald-500',
  planned: 'bg-slate-800',
};

export interface YearTimelineViewProps {
  items: ProgramItemView[];
  year: SchoolYearDto | null;
  weeks: TimelineWeek[];
  months: TimelineMonth[];
  terms: TimelineTerm[];
  schoolTerms: SchoolTermView[];
  groupByTerm: boolean;
  collapsedTerms: Set<TermType>;
  onToggleTerm: (term: TermType) => void;
  onPatch: (id: number, body: UpdateProgramItemInput) => Promise<void>;
  onSelectItem: (item: ProgramItemView) => void;
}

export function YearTimelineView({
  items,
  year,
  weeks,
  months,
  terms,
  schoolTerms,
  groupByTerm,
  collapsedTerms,
  onToggleTerm,
  onPatch,
  onSelectItem,
}: YearTimelineViewProps) {
  const [drag, setDrag] = useState<TimelineDrag | null>(null);
  const dragRef = useRef<TimelineDrag | null>(null);
  const movedRef = useRef(false);
  const gridRef = useRef<HTMLDivElement | null>(null);

  const totalWeeks = weeks.length;
  const todayIso = todayInAlgiers();
  const todayMonth = Number(todayIso.slice(5, 7)) - 1;
  const todayDay = Number(todayIso.slice(8, 10));
  const todayWeek =
    year && todayIso >= year.startsOn && todayIso <= year.endsOn
      ? schoolWeekOf(todayIso, year.startsOn)
      : null;
  const todayPct =
    todayWeek !== null && totalWeeks > 0 ? ((todayWeek - 0.5) / totalWeeks) * 100 : null;

  // Pointer drag: whole weeks only. In RTL, moving the pointer left means later weeks.
  const onPointerDown = (e: React.PointerEvent, id: number, mode: TimelineDrag['mode']) => {
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    movedRef.current = false;
    const next: TimelineDrag = { id, mode, startX: e.clientX, deltaWeeks: 0 };
    dragRef.current = next;
    setDrag(next);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d || totalWeeks <= 0) return;
    if (Math.abs(d.startX - e.clientX) > 4) movedRef.current = true;
    const gridWidth = gridRef.current?.getBoundingClientRect().width || totalWeeks * 24;
    const weekPx = gridWidth / totalWeeks;
    const deltaWeeks = Math.round((d.startX - e.clientX) / weekPx);
    if (deltaWeeks !== d.deltaWeeks) {
      dragRef.current = { ...d, deltaWeeks };
      setDrag(dragRef.current);
    }
  };

  const onPointerUp = () => {
    const d = dragRef.current;
    const didMove = movedRef.current;
    dragRef.current = null;
    movedRef.current = false;
    setDrag(null);
    if (!d) return;
    const item = items.find((i) => i.id === d.id);
    if (!item) return;

    if (!didMove && d.deltaWeeks === 0 && d.mode === 'move') {
      onSelectItem(item);
      return;
    }
    if (d.deltaWeeks === 0) return;

    const shift = d.deltaWeeks * 7;
    if (d.mode === 'move') {
      void onPatch(item.id, {
        plannedStart: addDays(item.plannedStart, shift),
        plannedEnd: addDays(item.plannedEnd, shift),
      });
    } else {
      const end = addDays(item.plannedEnd, shift);
      if (end >= item.plannedStart) void onPatch(item.id, { plannedEnd: end });
    }
  };

  const handleBarKeyDown = (e: React.KeyboardEvent, item: ProgramItemView) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelectItem(item);
      return;
    }
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const deltaWeeks = e.key === 'ArrowLeft' ? 1 : -1;
    const shift = deltaWeeks * 7;
    if (e.shiftKey) {
      const end = addDays(item.plannedEnd, shift);
      if (end >= item.plannedStart) void onPatch(item.id, { plannedEnd: end });
    } else {
      void onPatch(item.id, {
        plannedStart: addDays(item.plannedStart, shift),
        plannedEnd: addDays(item.plannedEnd, shift),
      });
    }
  };

  return (
    <div className="rounded-xl border border-border bg-card shadow-2xs overflow-hidden">
      <div
        className="overflow-auto max-h-[68vh]"
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
      >
        <div className="w-full min-w-[1180px]">
          {/* Sticky Header (Term + Month rows) */}
          <div className="sticky top-0 z-30 bg-card border-b border-border">
            <div className="flex border-b border-border text-[11px] font-semibold bg-muted/40 text-muted-foreground">
              <div className="w-[260px] shrink-0 sticky start-0 z-30 bg-muted/40 px-3 py-2 flex items-center justify-between border-e border-border">
                <span>النشاط والبطاقة التقنية</span>
                <span className="font-normal tabular-nums">{items.length} نشاط</span>
              </div>
              <div className="flex-1 flex min-w-0">
                {terms.map((t) => (
                  <div
                    key={t.key}
                    style={{ width: totalWeeks > 0 ? `${(t.span / totalWeeks) * 100}%` : undefined }}
                    className="px-2 py-2 border-s border-border text-center text-foreground truncate"
                  >
                    {t.label}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex text-xs font-semibold bg-muted/20">
              <div className="w-[260px] shrink-0 sticky start-0 z-30 bg-card px-3 py-2 text-muted-foreground border-e border-border">
                النشاط
              </div>
              <div className="flex-1 flex min-w-0">
                {months.map((m) => {
                  const isCurrentMonth = m.month === todayMonth;
                  return (
                    <div
                      key={m.key}
                      title={MONTHS_AR[m.month]}
                      style={{
                        width: totalWeeks > 0 ? `${(m.span / totalWeeks) * 100}%` : undefined,
                      }}
                      className={`px-0.5 py-2 border-s border-border text-center whitespace-nowrap ${
                        m.span === 1 ? 'text-[10px]' : 'text-xs'
                      } ${
                        isCurrentMonth ? 'bg-blue-50/70 text-blue-600 font-bold' : 'text-foreground'
                      }`}
                    >
                      {MONTHS_AR[m.month]}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Rows */}
          <div className="relative">
            {(groupByTerm
              ? groupItemsByTerm(items, schoolTerms)
              : [{ term: 'ALL' as const, label: '', items }]
            ).map((group, groupIdx) => {
              const isCollapsed = group.term !== 'ALL' && collapsedTerms.has(group.term);
              const visibleGroupItems = isCollapsed ? [] : group.items;
              return (
              <Fragment key={group.term}>
                {groupByTerm && group.term !== 'ALL' && (
                  <div className="flex border-b border-border bg-muted/40 h-9 items-center">
                    <button
                      type="button"
                      aria-expanded={!isCollapsed}
                      onClick={() => onToggleTerm(group.term as TermType)}
                      className="w-[260px] shrink-0 sticky start-0 z-20 bg-muted/40 hover:bg-muted/70 px-3 h-full flex items-center gap-1.5 text-xs font-bold text-foreground border-e border-border text-start transition-colors"
                    >
                      {isCollapsed ? (
                        <ChevronLeft className="h-3.5 w-3.5 text-muted-foreground shrink-0" aria-hidden />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" aria-hidden />
                      )}
                      <span>{group.label}</span>
                      <span className="text-[11px] font-normal text-muted-foreground tabular-nums">
                        ({group.items.length})
                      </span>
                    </button>
                    <div className="relative flex-1 h-full min-w-0">
                      {todayPct !== null && (
                        <div
                          className="pointer-events-none absolute inset-y-0 z-10 w-[1.5px] bg-rose-500/75"
                          style={{ insetInlineStart: `${todayPct}%` }}
                          aria-hidden
                        />
                      )}
                    </div>
                  </div>
                )}

                {visibleGroupItems.map((item, rowIdx) => {
                  const isFirstRow = groupIdx === 0 && rowIdx === 0;
                  const bar = computeBarPercent(item, year, totalWeeks, drag);
                  const tone = getBarTone(item);
                  const pct = itemProgressPct(item);
                  const badgeStyle =
                    (item.categoryCode && CATEGORY_BADGE_STYLES[item.categoryCode]) ||
                    'bg-slate-100 text-slate-700 border-slate-200';

                  return (
                    <div
                      key={item.id}
                      className="flex border-b border-border/70 h-11 items-center hover:bg-muted/20 transition-colors"
                    >
                      <div className="w-[260px] shrink-0 sticky start-0 z-20 bg-card px-3 h-full flex items-center gap-2 min-w-0 border-e border-border">
                        <span
                          className={`h-2 w-2 rounded-full shrink-0 ${DOT_TONES[tone]}`}
                          aria-hidden
                        />
                        {item.categoryCode && (
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-bold shrink-0 ${badgeStyle}`}
                          >
                            {item.categoryCode}
                          </span>
                        )}
                        <Link
                          href={`/program/tasks/${item.id}`}
                          title={item.titleAr}
                          className="text-xs font-medium text-foreground truncate hover:underline"
                        >
                          {item.titleAr}
                        </Link>
                      </div>

                      <div
                        ref={isFirstRow ? gridRef : undefined}
                        className="relative flex-1 h-full min-w-0"
                      >
                        {months.map((m, idx) => {
                          let offsetWeeks = 0;
                          for (let i = 0; i < idx; i++) offsetWeeks += months[i]!.span;
                          return (
                            <div
                              key={m.key}
                              className={`absolute inset-y-0 border-s border-border/50 ${
                                m.month === todayMonth ? 'bg-blue-50/25' : ''
                              }`}
                              style={{
                                insetInlineStart:
                                  totalWeeks > 0 ? `${(offsetWeeks / totalWeeks) * 100}%` : '0%',
                                width: totalWeeks > 0 ? `${(m.span / totalWeeks) * 100}%` : '0%',
                              }}
                              aria-hidden
                            />
                          );
                        })}

                        {weeks.map((w) =>
                          w.holiday ? (
                            <div
                              key={w.n}
                              className="absolute inset-y-0 bg-zinc-100/80"
                              style={{
                                insetInlineStart: `${((w.n - 1) / totalWeeks) * 100}%`,
                                width: `${(1 / totalWeeks) * 100}%`,
                              }}
                              aria-hidden
                            />
                          ) : null,
                        )}

                        {todayPct !== null && (
                          <div
                            className="pointer-events-none absolute inset-y-0 z-10 w-[1.5px] bg-rose-500/75"
                            style={{ insetInlineStart: `${todayPct}%` }}
                            aria-hidden
                          >
                            {isFirstRow && (
                              <span className="absolute -top-0.5 -translate-x-1/2 rounded bg-rose-500 px-1.5 py-0.5 text-[9px] font-bold text-white shadow-xs whitespace-nowrap">
                                اليوم
                              </span>
                            )}
                          </div>
                        )}

                        {bar && (
                          <div
                            role="button"
                            tabIndex={0}
                            aria-label={`${item.titleAr}: ${item.plannedStart} → ${item.plannedEnd} (${pct}%)`}
                            onPointerDown={
                              item.isPermanent ? undefined : (e) => onPointerDown(e, item.id, 'move')
                            }
                            onClick={item.isPermanent ? () => onSelectItem(item) : undefined}
                            onKeyDown={(e) => handleBarKeyDown(e, item)}
                            className={`absolute top-2.5 h-6 rounded-md border overflow-hidden touch-none shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                              item.isPermanent ? 'cursor-pointer' : 'cursor-grab'
                            } ${BAR_TRACK_TONES[tone]}`}
                            style={{
                              insetInlineStart: `${bar.inlineStartPct}%`,
                              width: `${bar.widthPct}%`,
                            }}
                          >
                            <div
                              className={`h-full transition-[width] duration-200 ${BAR_FILL_TONES[tone]}`}
                              style={{ width: `${Math.max(pct, pct > 0 ? 15 : 14)}%` }}
                            />
                            {pct > 0 && (
                              <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-white drop-shadow-xs pointer-events-none">
                                {pct}%
                              </span>
                            )}
                            <span
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                onPointerDown(e, item.id, 'resize');
                              }}
                              className="absolute inset-y-0 end-0 w-2 cursor-ew-resize bg-black/15 hover:bg-black/30"
                              aria-hidden
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </Fragment>
              );
            })}
          </div>
        </div>
      </div>

      {/* Footer Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-muted/20 border-t border-border text-[11px] text-muted-foreground">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" aria-hidden />
            <span>متأخر</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-blue-600" aria-hidden />
            <span>قيد التنفيذ</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-slate-800" aria-hidden />
            <span>مبرمج</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" aria-hidden />
            <span>مكتمل</span>
          </span>
          <span className="text-border">|</span>
          <span className="inline-flex items-center gap-1.5 text-rose-600 font-medium">
            <span className="h-3 w-0.5 bg-rose-500" aria-hidden />
            <span>
              اليوم ({todayDay} {MONTHS_AR[todayMonth]})
            </span>
          </span>
        </div>
        <span>انقر على أي شريط زمني لتحديث نسبة الإنجاز أو تغيير الشهر</span>
      </div>
    </div>
  );
}
