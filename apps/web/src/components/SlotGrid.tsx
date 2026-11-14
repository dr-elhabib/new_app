'use client';

import { PERIOD_TIMES, type Period, type SchoolDay, type SchoolSlot } from '@oriachad/shared';

const DAYS: Array<{ day: SchoolDay; label: string }> = [
  { day: 0, label: 'الأحد' },
  { day: 1, label: 'الإثنين' },
  { day: 2, label: 'الثلاثاء' },
  { day: 3, label: 'الأربعاء' },
  { day: 4, label: 'الخميس' },
];

const PERIODS: Period[] = [1, 2, 3, 4, 5, 6, 7, 8];

interface SlotGridProps {
  value: SchoolSlot[];
  onChange?: (slots: SchoolSlot[]) => void;
  readOnly?: boolean;
  activeLabel?: string;
  inactiveLabel?: string;
}

export function SlotGrid({
  value,
  onChange,
  readOnly = false,
  activeLabel = 'فترة راحة',
  inactiveLabel = 'دراسة',
}: SlotGridProps) {
  const isSelected = (day: SchoolDay, period: Period) => {
    return value.some((s) => s.day === day && s.period === period);
  };

  const toggleSlot = (day: SchoolDay, period: Period) => {
    if (readOnly || !onChange) return;
    const exists = isSelected(day, period);
    if (exists) {
      onChange(value.filter((s) => !(s.day === day && s.period === period)));
    } else {
      onChange([...value, { day, period }]);
    }
  };

  return (
    <div className="overflow-x-auto border border-gray-200 rounded-xl bg-white shadow-sm p-4 text-right">
      <div className="flex items-center justify-between mb-3 text-xs text-gray-500">
        <span className="font-semibold text-gray-700">جدول الحصص الأسبوعي (5 أيام × 8 فترات)</span>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-amber-100 border border-amber-300 inline-block" />
            <span>{activeLabel}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-gray-50 border border-gray-200 inline-block" />
            <span>{inactiveLabel}</span>
          </div>
        </div>
      </div>

      <table className="w-full text-center border-collapse text-xs">
        <thead>
          <tr className="bg-gray-50 border-b border-gray-200 text-gray-700">
            <th className="py-2.5 px-3 font-semibold text-right border-l border-gray-200 w-24">
              اليوم
            </th>
            {PERIODS.map((p) => (
              <th key={p} className="py-2 px-1 font-medium border-l border-gray-200">
                <div className="font-bold text-gray-800">ح {p}</div>
                <div className="text-[10px] text-gray-400 font-mono mt-0.5">
                  {PERIOD_TIMES[p].start}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {DAYS.map(({ day, label }) => (
            <tr key={day} className="hover:bg-gray-50/50">
              <td className="py-3 px-3 font-semibold text-gray-800 text-right bg-gray-50/70 border-l border-gray-200">
                {label}
              </td>
              {PERIODS.map((period) => {
                const selected = isSelected(day, period);
                return (
                  <td key={period} className="p-1 border-l border-gray-100">
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => toggleSlot(day, period)}
                      title={`${label} - الحصة ${period} (${PERIOD_TIMES[period].start} - ${PERIOD_TIMES[period].end})`}
                      className={`w-full py-2.5 rounded-lg border text-[11px] font-medium transition-colors ${
                        selected
                          ? 'bg-amber-100 border-amber-300 text-amber-900 shadow-sm'
                          : 'bg-white border-gray-200 text-gray-400 hover:border-gray-300 hover:bg-gray-50'
                      } ${readOnly ? 'cursor-default' : 'cursor-pointer hover:scale-[1.02]'}`}
                    >
                      {selected ? 'راحة' : '—'}
                    </button>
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
