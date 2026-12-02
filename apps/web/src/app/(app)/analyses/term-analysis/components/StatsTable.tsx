import type { GroupStats } from '@oriachad/shared';
import { formatAverageAr, formatPercentAr } from '@/lib/dashboard-format';

export interface StatsRow {
  key: string;
  labelAr: string;
  stats: GroupStats;
  rank?: number | null;
}

const rate = (v: number | null) => (v === null ? '—' : formatPercentAr(v));

/** One row per group (level, stream or class) with the columns of the official report. */
export function StatsTable({ captionAr, rows, showRank }: { captionAr: string; rows: StatsRow[]; showRank?: boolean }) {
  if (rows.length === 0) return null;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs text-start">
        <caption className="text-start text-sm font-semibold text-slate-700 py-2">{captionAr}</caption>
        <thead className="bg-slate-50 text-slate-600">
          <tr>
            {['', 'العدد', 'المعدل', 'نسبة النجاح', 'أقل من 10', 'المعيدون', 'أعلى معدل', 'أدنى معدل'].map((h) => (
              <th key={h || 'label'} scope="col" className="px-2 py-2 text-start font-semibold">
                {h}
              </th>
            ))}
            {showRank && (
              <th scope="col" className="px-2 py-2 text-start font-semibold">
                الرتبة
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map(({ key, labelAr, stats: s, rank }) => (
            <tr key={key}>
              <th scope="row" className="px-2 py-1.5 text-start font-semibold text-slate-800">
                {labelAr}
              </th>
              <td className="px-2 py-1.5 tabular-nums">{`${s.withAverage} من ${s.headcount}`}</td>
              <td className="px-2 py-1.5 tabular-nums">{formatAverageAr(s.average)}</td>
              <td className="px-2 py-1.5 tabular-nums">{rate(s.passRate)}</td>
              <td className="px-2 py-1.5 tabular-nums">{s.below10Count}</td>
              <td className="px-2 py-1.5 tabular-nums">{s.repeaters}</td>
              <td className="px-2 py-1.5 tabular-nums">{formatAverageAr(s.highest)}</td>
              <td className="px-2 py-1.5 tabular-nums">{formatAverageAr(s.lowest)}</td>
              {showRank && <td className="px-2 py-1.5 tabular-nums">{rank ?? '—'}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
