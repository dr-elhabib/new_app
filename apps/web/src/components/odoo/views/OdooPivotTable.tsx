import * as React from 'react';
import { cn } from '@/lib/utils';

export interface OdooPivotDimension {
  key: string;
  label: string;
}

export interface OdooPivotMeasure {
  key: string;
  label: string;
  aggregate: 'sum' | 'avg' | 'count' | 'min' | 'max';
}

export interface OdooPivotTableProps {
  data: Array<Record<string, unknown>>;
  rows: OdooPivotDimension[];
  columns: OdooPivotDimension[];
  measures: OdooPivotMeasure[];
  expandable?: boolean;
  className?: string;
}

function computeAggregate(
  values: number[],
  aggregate: 'sum' | 'avg' | 'count' | 'min' | 'max'
): number {
  if (values.length === 0) return 0;
  switch (aggregate) {
    case 'sum':
      return values.reduce((acc, v) => acc + v, 0);
    case 'avg':
      return Math.round((values.reduce((acc, v) => acc + v, 0) / values.length) * 100) / 100;
    case 'count':
      return values.length;
    case 'min':
      return Math.min(...values);
    case 'max':
      return Math.max(...values);
  }
}

export const OdooPivotTable: React.FC<OdooPivotTableProps> = ({
  data,
  rows,
  columns,
  measures,
  className,
}) => {
  const rowDim = rows[0];
  const colDim = columns[0];
  const measure = measures[0] ?? { key: 'value', label: 'القيمة', aggregate: 'sum' as const };

  const rowValues = React.useMemo(() => {
    if (!rowDim) return [];
    return Array.from(new Set(data.map((d) => String(d[rowDim.key] ?? ''))));
  }, [data, rowDim]);

  const colValues = React.useMemo(() => {
    if (!colDim) return [];
    return Array.from(new Set(data.map((d) => String(d[colDim.key] ?? ''))));
  }, [data, colDim]);

  const getCellValue = (rVal: string, cVal: string) => {
    if (!rowDim || !colDim) return 0;
    const matching = data.filter(
      (d) => String(d[rowDim.key]) === rVal && String(d[colDim.key]) === cVal
    );
    const nums = matching.map((d) => Number(d[measure.key]) || 0);
    return computeAggregate(nums, measure.aggregate);
  };

  const getRowTotal = (rVal: string) => {
    if (!rowDim) return 0;
    const matching = data.filter((d) => String(d[rowDim.key]) === rVal);
    const nums = matching.map((d) => Number(d[measure.key]) || 0);
    return computeAggregate(nums, measure.aggregate);
  };

  const getColTotal = (cVal: string) => {
    if (!colDim) return 0;
    const matching = data.filter((d) => String(d[colDim.key]) === cVal);
    const nums = matching.map((d) => Number(d[measure.key]) || 0);
    return computeAggregate(nums, measure.aggregate);
  };

  const grandTotal = React.useMemo(() => {
    const nums = data.map((d) => Number(d[measure.key]) || 0);
    return computeAggregate(nums, measure.aggregate);
  }, [data, measure]);

  return (
    <div
      className={cn(
        'w-full overflow-x-auto rounded-lg border border-border bg-card text-card-foreground shadow-sm',
        className
      )}
    >
      <table className="w-full border-collapse text-start text-sm">
        <thead className="border-b border-border bg-muted/50 text-foreground font-semibold">
          <tr>
            <th className="px-3 py-2.5 text-start font-medium text-xs text-muted-foreground uppercase">
              {rowDim?.label ?? 'البُعد'}
            </th>
            {colValues.map((cVal) => (
              <th
                key={cVal}
                className="px-3 py-2.5 text-end font-medium text-xs text-foreground uppercase"
              >
                {cVal}
              </th>
            ))}
            <th className="px-3 py-2.5 text-end font-semibold text-xs text-primary uppercase bg-muted/30">
              المجموع
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-border/40">
          {rowValues.map((rVal) => (
            <tr key={rVal} className="hover:bg-muted/30 transition-colors">
              <td className="px-3 py-2 font-medium text-foreground text-start">
                {rVal}
              </td>
              {colValues.map((cVal) => {
                const val = getCellValue(rVal, cVal);
                return (
                  <td key={cVal} className="px-3 py-2 text-end text-muted-foreground">
                    {val}
                  </td>
                );
              })}
              <td className="px-3 py-2 text-end font-semibold text-foreground bg-muted/20">
                {getRowTotal(rVal)}
              </td>
            </tr>
          ))}
        </tbody>

        <tfoot className="border-t-2 border-border bg-muted/40 font-semibold text-foreground">
          <tr>
            <td className="px-3 py-2.5 text-start font-semibold">المجموع الكلي</td>
            {colValues.map((cVal) => (
              <td key={cVal} className="px-3 py-2.5 text-end font-semibold">
                {getColTotal(cVal)}
              </td>
            ))}
            <td className="px-3 py-2.5 text-end font-bold text-primary bg-muted/40">
              {grandTotal}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
};
