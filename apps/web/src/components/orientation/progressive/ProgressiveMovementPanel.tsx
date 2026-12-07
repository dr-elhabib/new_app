'use client';

import { formatClassCodeAr, type ProgressiveOrientationResult } from '@oriachad/shared';

interface ProgressiveMovementPanelProps {
  movement: ProgressiveOrientationResult['movement'];
  departures: ProgressiveOrientationResult['departures'];
}

/** Displays orientation proposal movement between T1 and T2 along with departed students. */
export function ProgressiveMovementPanel({ movement, departures }: ProgressiveMovementPanelProps) {
  if (movement.length === 0 && departures.length === 0) {
    return (
      <p className="py-8 text-center text-xs text-slate-500">
        لا توجد حركة توجيه مسجلة بين المحطتين.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {movement.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-xs font-bold text-slate-800">انتقال المقترحات بين ف1 وف2</h3>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
                  <th className="px-3 py-2 text-start font-semibold">مقترح ف1</th>
                  <th className="px-3 py-2 text-start font-semibold">مقترح ف2</th>
                  <th className="px-3 py-2 text-start font-semibold">عدد التلاميذ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {movement.map((m, idx) => (
                  <tr key={`${m.fromNameAr ?? 'none'}-${m.toNameAr ?? 'none'}-${idx}`} className="hover:bg-slate-50/60">
                    <td className="px-3 py-2 text-slate-700">{m.fromNameAr ?? 'بلا اقتراح'}</td>
                    <td className="px-3 py-2 font-medium text-slate-900">{m.toNameAr ?? 'بلا اقتراح'}</td>
                    <td className="px-3 py-2 font-bold tabular-nums text-slate-900">{m.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {departures.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-xs font-bold text-slate-800">التلاميذ المغادرون بعد ف1 ({departures.length})</h3>
          <div className="flex flex-wrap gap-2">
            {departures.map((d) => (
              <span
                key={d.studentId}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700"
              >
                <span className="font-semibold text-slate-900">{d.nameAr}</span>
                <span className="text-slate-500">({formatClassCodeAr(d.classCode)})</span>
              </span>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
