'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  PERIOD_TIMES,
  type ProgramItemView,
  type WeekSlotView,
  type WeekView,
} from '@oriachad/shared';
import { DAYS_AR, PERIODS } from '../../program-constants';

export interface WeekTimetableGridProps {
  data: WeekView;
  draggedItem?: ProgramItemView | null;
  onAddCustom: (day: number, period: number) => void;
  onClearSlot: (day: number, period: number) => void;
  onMoveSlot: (from: { day: number; period: number }, to: { day: number; period: number }) => void;
  onDropItem?: (item: ProgramItemView, day: number, period: number) => void;
  onMarkTaskDone?: (programItemId: number) => void;
}

export function WeekTimetableGrid({
  data,
  draggedItem,
  onAddCustom,
  onClearSlot,
  onMoveSlot,
  onDropItem,
  onMarkTaskDone,
}: WeekTimetableGridProps) {
  const [dragFrom, setDragFrom] = useState<WeekSlotView | null>(null);

  const cell = (day: number, period: number) =>
    data.slots.find((s) => s.day === day && s.period === period);

  const drop = (day: number, period: number) => {
    if (draggedItem && onDropItem && !cell(day, period)) {
      onDropItem(draggedItem, day, period);
      return;
    }
    const from = dragFrom;
    setDragFrom(null);
    if (!from || (from.day === day && from.period === period)) return;
    onMoveSlot({ day: from.day, period: from.period }, { day, period });
  };

  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-2xs">
      <table className="w-full border-collapse text-sm min-w-[720px]">
        <thead>
          <tr>
            <th className="p-3 border-b border-border bg-muted/60 text-start w-28 font-semibold text-foreground text-xs">
              الحصة
            </th>
            {DAYS_AR.map((d, i) => (
              <th
                key={d}
                className={`p-3 border-b border-s border-border text-center ${
                  data.holidayDays[i] ? 'bg-muted/30 text-muted-foreground' : 'bg-muted/60 text-foreground'
                }`}
              >
                <div className="font-semibold text-sm">{d}</div>
                <div className="text-xs font-normal text-muted-foreground tabular-nums mt-0.5">
                  {data.dates[i]}
                </div>
                {data.holidayDays[i] && (
                  <div className="text-[11px] font-semibold text-amber-700 mt-0.5">عطلة</div>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {PERIODS.map((p) => (
            <tr key={p} className="hover:bg-muted/20 transition-colors">
              <th className="p-3 border-s border-border text-xs font-medium text-muted-foreground text-start tabular-nums bg-muted/20">
                {PERIOD_TIMES[p].start} – {PERIOD_TIMES[p].end}
              </th>
              {DAYS_AR.map((_, day) => {
                const slot = cell(day, p);
                const holiday = data.holidayDays[day];
                const isDone = slot?.programItemStatus === 'DONE';
                return (
                  <td
                    key={day}
                    onDragOver={(e) => !holiday && e.preventDefault()}
                    onDrop={() => !holiday && drop(day, p)}
                    className={`border-s border-border p-1.5 h-16 align-top transition-colors ${
                      holiday ? 'bg-muted/30' : 'bg-background'
                    }`}
                  >
                    {slot ? (
                      <div
                        draggable
                        onDragStart={() => setDragFrom(slot)}
                        className={`h-full rounded-lg p-2 text-xs cursor-grab shadow-2xs transition-colors ${
                          isDone
                            ? 'bg-emerald-500/10 border border-emerald-500/25 text-emerald-950'
                            : slot.isCustom
                              ? 'bg-purple-500/10 border border-purple-500/20 text-purple-900'
                              : 'bg-primary/10 border border-primary/20 text-primary-foreground'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1">
                          {slot.programItemId ? (
                            <Link
                              href={`/program/tasks/${slot.programItemId}`}
                              className="font-bold text-foreground leading-tight hover:underline"
                            >
                              {slot.titleAr}
                            </Link>
                          ) : (
                            <span className="font-bold text-foreground leading-tight">
                              {slot.titleAr}
                            </span>
                          )}
                          <div className="flex items-center gap-0.5 shrink-0">
                            {slot.programItemId && !isDone && onMarkTaskDone && (
                              <button
                                type="button"
                                aria-label="تأكيد إنجاز المهمة"
                                title="تأكيد الإنجاز"
                                onClick={() => onMarkTaskDone(slot.programItemId!)}
                                className="text-emerald-700 hover:text-emerald-900 text-xs font-bold leading-none px-1"
                              >
                                ✓
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label="حذف من الأسبوع"
                              onClick={() => onClearSlot(day, p)}
                              className="text-muted-foreground hover:text-destructive text-sm font-bold leading-none px-1"
                            >
                              ×
                            </button>
                          </div>
                        </div>
                        {isDone && (
                          <div className="text-[10px] font-semibold text-emerald-700 mt-1">
                            ✓ منجزة
                          </div>
                        )}
                        {slot.note && (
                          <div className="text-[11px] text-muted-foreground mt-1 line-clamp-1">
                            {slot.note}
                          </div>
                        )}
                      </div>
                    ) : (
                      !holiday && (
                        <button
                          type="button"
                          aria-label={`إضافة نشاط ${DAYS_AR[day]} الحصة ${p}`}
                          onClick={() => onAddCustom(day, p)}
                          className="w-full h-full text-muted-foreground/30 hover:text-primary hover:bg-muted/40 rounded-lg text-lg font-bold transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        >
                          +
                        </button>
                      )
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
