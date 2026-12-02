import type { GroupStats } from '@oriachad/shared';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { formatAverageAr, formatPercentAr } from '@/lib/dashboard-format';

export interface StatsRow {
  key: string;
  labelAr: string;
  stats: GroupStats;
  rank?: number | null;
}

const rate = (v: number | null) => (v === null ? '—' : formatPercentAr(v));

const COLUMNS: DataTableColumn<StatsRow>[] = [
  { key: 'label', header: '', render: (r) => <span className="font-semibold text-slate-800">{r.labelAr}</span> },
  { key: 'count', header: 'العدد', render: (r) => `${r.stats.withAverage} من ${r.stats.headcount}` },
  { key: 'average', header: 'المعدل', render: (r) => formatAverageAr(r.stats.average) },
  { key: 'pass', header: 'نسبة النجاح', render: (r) => rate(r.stats.passRate) },
  { key: 'below', header: 'أقل من 10', render: (r) => r.stats.below10Count },
  { key: 'repeaters', header: 'المعيدون', render: (r) => r.stats.repeaters },
  { key: 'highest', header: 'أعلى معدل', render: (r) => formatAverageAr(r.stats.highest) },
  { key: 'lowest', header: 'أدنى معدل', render: (r) => formatAverageAr(r.stats.lowest) },
];
const RANK: DataTableColumn<StatsRow> = { key: 'rank', header: 'الرتبة', render: (r) => r.rank ?? '—' };

/** One row per group (level, stream or class) with the columns of the official report. */
export function StatsTable({ captionAr, rows, showRank }: { captionAr: string; rows: StatsRow[]; showRank?: boolean }) {
  if (rows.length === 0) return null;
  return (
    <section className="space-y-1.5">
      <h3 className="text-sm font-semibold text-slate-700">{captionAr}</h3>
      <DataTable caption={captionAr} columns={showRank ? [...COLUMNS, RANK] : COLUMNS} rows={rows} rowKey={(r) => r.key} />
    </section>
  );
}
