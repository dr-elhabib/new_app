'use client';

import { useEffect, useState } from 'react';
import { Coffee, Sparkles, Sun } from 'lucide-react';
import { PERIOD_TIMES, type Period, type SchoolDay, type SchoolSlot } from '@oriachad/shared';

const DAYS: Array<{ day: SchoolDay; label: string }> = [
  { day: 0, label: 'الأحد' },
  { day: 1, label: 'الإثنين' },
  { day: 2, label: 'الثلاثاء' },
  { day: 3, label: 'الأربعاء' },
  { day: 4, label: 'الخميس' },
];

const MORNING_PERIODS: Period[] = [1, 2, 3, 4];
const AFTERNOON_PERIODS: Period[] = [5, 6, 7, 8];

interface SlotGridProps {
  value: SchoolSlot[];
  onChange?: (slots: SchoolSlot[]) => void;
  readOnly?: boolean;
  activeLabel?: string;
  inactiveLabel?: string;
  showMiddayBreak?: boolean;
  interactiveDrag?: boolean;
  className?: string;
}

export function SlotGrid({
  value,
  onChange,
  readOnly = false,
  activeLabel = 'فترة فراغ / راحة',
  inactiveLabel = 'حصة دراسة',
  showMiddayBreak = true,
  interactiveDrag = true,
  className = '',
}: SlotGridProps) {
  const [isMouseDown, setIsMouseDown] = useState(false);
  const [dragMode, setDragMode] = useState<'add' | 'remove' | null>(null);

  useEffect(() => {
    const handleMouseUp = () => {
      setIsMouseDown(false);
      setDragMode(null);
    };
    window.addEventListener('mouseup', handleMouseUp);
    return () => window.removeEventListener('mouseup', handleMouseUp);
  }, []);

  const isSelected = (day: SchoolDay, period: Period) => {
    return value.some((s) => s.day === day && s.period === period);
  };

  const handleCellMouseDown = (day: SchoolDay, period: Period, e: React.MouseEvent) => {
    if (readOnly || !onChange) return;
    if (e.button !== 0) return;

    const selected = isSelected(day, period);
    const mode = selected ? 'remove' : 'add';
    setDragMode(mode);
    setIsMouseDown(true);

    if (mode === 'add') {
      onChange([...value, { day, period }]);
    } else {
      onChange(value.filter((s) => !(s.day === day && s.period === period)));
    }
  };

  const handleCellMouseEnter = (day: SchoolDay, period: Period) => {
    if (readOnly || !onChange || !isMouseDown || !dragMode || !interactiveDrag) return;

    const selected = isSelected(day, period);
    if (dragMode === 'add' && !selected) {
      onChange([...value, { day, period }]);
    } else if (dragMode === 'remove' && selected) {
      onChange(value.filter((s) => !(s.day === day && s.period === period)));
    }
  };

  const handleKeyDown = (day: SchoolDay, period: Period, e: React.KeyboardEvent) => {
    if (readOnly || !onChange) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const selected = isSelected(day, period);
      if (selected) {
        onChange(value.filter((s) => !(s.day === day && s.period === period)));
      } else {
        onChange([...value, { day, period }]);
      }
    }
  };

  const renderCell = (day: SchoolDay, period: Period, dayLabel: string) => {
    const selected = isSelected(day, period);
    return (
      <td key={period} className="p-1 border-l border-slate-100 select-none">
        <button
          type="button"
          disabled={readOnly}
          onMouseDown={(e) => handleCellMouseDown(day, period, e)}
          onMouseEnter={() => handleCellMouseEnter(day, period)}
          onKeyDown={(e) => handleKeyDown(day, period, e)}
          title={`${dayLabel} - الحصة ${period} (${PERIOD_TIMES[period].start} - ${PERIOD_TIMES[period].end})`}
          className={`w-full h-11 rounded-xl border text-xs font-medium transition-colors flex items-center justify-center gap-1.5 select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
            selected
              ? 'bg-amber-100/90 border-amber-300 text-amber-900 shadow-xs'
              : 'bg-white border-slate-200 text-slate-300 hover:border-slate-300 hover:bg-slate-50/60'
          } ${readOnly ? 'cursor-default' : 'cursor-pointer'}`}
        >
          {selected ? (
            <>
              <Coffee className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span>راحة</span>
            </>
          ) : (
            <span>—</span>
          )}
        </button>
      </td>
    );
  };

  return (
    <div className={`overflow-x-auto text-right select-none ${className}`}>
      {/* Subheader / Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-muted-foreground mb-4">
        <div className="flex items-center gap-2 font-medium text-slate-700">
          <span>جدول الحصص الأسبوعي (5 أيام × 8 فترات)</span>
          <span className="text-slate-300">•</span>
          <span className="flex items-center gap-1 text-slate-500 font-normal">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>انقر أو اسحب على الخانات لتحديد فترات الراحة</span>
          </span>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-md bg-amber-100 border border-amber-300 inline-block shrink-0" />
            <span className="text-slate-600 font-medium">{activeLabel}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-md bg-white border border-slate-200 inline-block shrink-0" />
            <span className="text-slate-500">{inactiveLabel}</span>
          </div>
        </div>
      </div>

      {/* Grid Table */}
      <table className="w-full text-center border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-100 text-slate-700">
            <th scope="col" className="py-2.5 px-3 font-semibold text-right border-l border-slate-100 w-28">
              اليوم
            </th>
            {MORNING_PERIODS.map((p) => (
              <th key={p} scope="col" className="py-2 px-1 font-medium border-l border-slate-100 min-w-[65px]">
                <div className="font-bold text-slate-800 text-xs">{p} ح</div>
                <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                  {PERIOD_TIMES[p].start}
                </div>
              </th>
            ))}
            {showMiddayBreak && (
              <th scope="col" className="w-8 py-2 px-0.5 text-center border-l border-slate-100" title="استراحة الظهيرة">
                <Sun className="w-4 h-4 text-amber-400 mx-auto" />
              </th>
            )}
            {AFTERNOON_PERIODS.map((p) => (
              <th key={p} scope="col" className="py-2 px-1 font-medium border-l border-slate-100 min-w-[65px]">
                <div className="font-bold text-slate-800 text-xs">{p} ح</div>
                <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                  {PERIOD_TIMES[p].start}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {DAYS.map(({ day, label }) => {
            const dayBreakCount = value.filter((s) => s.day === day).length;
            return (
              <tr key={day} className="hover:bg-slate-50/40">
                <td className="py-3 px-3 font-semibold text-slate-800 text-right border-l border-slate-100">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800">{label}</span>
                    {dayBreakCount > 0 ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-200/60 tabular-nums">
                        {dayBreakCount} راحة
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-400 tabular-nums">
                        0
                      </span>
                    )}
                  </div>
                </td>
                {MORNING_PERIODS.map((period) => renderCell(day, period, label))}
                {showMiddayBreak && (
                  <td className="w-8 p-0 text-center border-l border-slate-100 bg-slate-50/20">
                    <div className="w-full h-full" />
                  </td>
                )}
                {AFTERNOON_PERIODS.map((period) => renderCell(day, period, label))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
