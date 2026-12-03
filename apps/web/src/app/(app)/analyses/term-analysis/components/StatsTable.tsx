import Link from 'next/link';
import type { GroupStats } from '@oriachad/shared';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { formatAverageAr, formatPercentAr } from '@/lib/dashboard-format';
import { cn } from '@/lib/utils';

export interface StatsRow {
  key: string;
  labelAr: string;
  stats: GroupStats;
  rank?: number | null;
}

const rate = (v: number | null) => (v === null ? '—' : formatPercentAr(v));

/** One row per group (level, stream or class) with coverage pills, colored metrics, and action button. */
export function StatsTable({
  captionAr,
  rows,
  showRank,
  onRowClick,
}: {
  captionAr: string;
  rows: StatsRow[];
  showRank?: boolean;
  onRowClick?: (key: string) => void;
}) {
  if (rows.length === 0) return null;

  const labelCol: DataTableColumn<StatsRow> = onRowClick
    ? {
        key: 'label',
        header: 'الكيان / القسم',
        render: (r) => (
          <button
            type="button"
            onClick={() => onRowClick(r.key)}
            className="font-semibold text-slate-800 hover:text-sky-700 hover:underline text-start"
          >
            {r.labelAr}
          </button>
        ),
      }
    : {
        key: 'label',
        header: 'الكيان / الفئة',
        render: (r) => <span className="font-semibold text-slate-800">{r.labelAr}</span>,
      };

  const baseCols: DataTableColumn<StatsRow>[] = [
    labelCol,
    {
      key: 'count',
      header: 'تغطية الرصد',
      render: (r) => {
        const complete = r.stats.headcount > 0 && r.stats.withAverage >= r.stats.headcount;
        return (
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums',
              complete
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-amber-200 bg-amber-50 text-amber-800',
            )}
          >
            <span
              aria-hidden="true"
              className={cn('size-1.5 rounded-full', complete ? 'bg-emerald-500' : 'bg-amber-500')}
            />
            {r.stats.withAverage} من {r.stats.headcount}
          </span>
        );
      },
    },
    {
      key: 'average',
      header: 'المعدل',
      render: (r) => <span className="font-bold text-slate-800 tabular-nums">{formatAverageAr(r.stats.average)}</span>,
    },
    {
      key: 'pass',
      header: 'نسبة النجاح',
      render: (r) => (
        <span className="font-semibold text-emerald-700 tabular-nums">{rate(r.stats.passRate)}</span>
      ),
    },
    {
      key: 'below',
      header: 'أقل من 10',
      render: (r) => (
        <span className={cn('font-semibold tabular-nums', r.stats.below10Count > 0 ? 'text-rose-600' : 'text-slate-600')}>
          {r.stats.below10Count}
        </span>
      ),
    },
    {
      key: 'minmax',
      header: 'أعلى / أدنى',
      render: (r) => (
        <span className="text-xs text-slate-500 tabular-nums">
          {formatAverageAr(r.stats.highest)} / {formatAverageAr(r.stats.lowest)}
        </span>
      ),
    },
  ];

  const rankCol: DataTableColumn<StatsRow> = {
    key: 'rank',
    header: 'الرتبة',
    render: (r) => r.rank ?? '—',
  };

  const actionCol: DataTableColumn<StatsRow> = {
    key: 'action',
    header: 'إجراء',
    render: (r) => {
      const complete = r.stats.headcount > 0 && r.stats.withAverage >= r.stats.headcount;
      if (!complete && r.stats.withAverage === 0) {
        return (
          <Link
            href="/data/grades"
            className="inline-flex h-7 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            إكمال النقاط
          </Link>
        );
      }
      return (
        <button
          type="button"
          onClick={() => onRowClick?.(r.key)}
          className="inline-flex h-7 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
        >
          معاينة
        </button>
      );
    },
  };

  const cols = [
    ...baseCols,
    ...(showRank ? [rankCol] : []),
    ...(onRowClick ? [actionCol] : []),
  ];

  return (
    <section className="space-y-1.5">
      <DataTable caption={captionAr} columns={cols} rows={rows} rowKey={(r) => r.key} />
    </section>
  );
}
