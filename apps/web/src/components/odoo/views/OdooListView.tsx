import * as React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface OdooListColumn<T = Record<string, unknown>> {
  key: string;
  label: string;
  sortable?: boolean;
  width?: string;
  render?: (val: unknown, row: T) => React.ReactNode;
}

export interface OdooListViewProps<
  T extends { id: string } = { id: string } & Record<string, unknown>,
> {
  columns: OdooListColumn<T>[];
  data: T[];
  selectedIds?: string[];
  onSelectChange?: (ids: string[]) => void;
  onSort?: (key: string, direction: 'asc' | 'desc') => void;
  onRowClick?: (row: T) => void;
  emptyMessage?: string;
  className?: string;
}

export function OdooListView<T extends { id: string }>({
  columns,
  data,
  selectedIds = [],
  onSelectChange,
  onSort,
  onRowClick,
  emptyMessage = 'لا توجد بيانات للعرض',
  className,
}: OdooListViewProps<T>) {
  const [currentSort, setCurrentSort] = React.useState<{
    key: string;
    direction: 'asc' | 'desc';
  } | null>(null);

  const masterCheckboxRef = React.useRef<HTMLInputElement>(null);

  const allSelected =
    data.length > 0 && data.every((item) => selectedIds.includes(item.id));
  const someSelected =
    !allSelected && data.some((item) => selectedIds.includes(item.id));

  React.useEffect(() => {
    if (masterCheckboxRef.current) {
      masterCheckboxRef.current.indeterminate = someSelected;
    }
  }, [someSelected]);

  const handleToggleAll = () => {
    if (!onSelectChange) return;
    if (allSelected) {
      onSelectChange([]);
    } else {
      onSelectChange(data.map((item) => item.id));
    }
  };

  const handleToggleRow = (id: string) => {
    if (!onSelectChange) return;
    if (selectedIds.includes(id)) {
      onSelectChange(selectedIds.filter((item) => item !== id));
    } else {
      onSelectChange([...selectedIds, id]);
    }
  };

  const handleSort = (key: string) => {
    const nextDirection: 'asc' | 'desc' =
      currentSort?.key === key && currentSort.direction === 'asc' ? 'desc' : 'asc';
    setCurrentSort({ key, direction: nextDirection });
    onSort?.(key, nextDirection);
  };

  return (
    <div
      className={cn(
        'w-full overflow-x-auto rounded-lg border border-border bg-card text-card-foreground shadow-sm',
        className
      )}
    >
      <table className="w-full border-collapse text-start text-sm">
        <thead className="border-b border-border bg-muted/40 text-muted-foreground">
          <tr>
            {onSelectChange && (
              <th className="w-10 px-3 py-2 text-start align-middle">
                <input
                  ref={masterCheckboxRef}
                  type="checkbox"
                  aria-label="تحديد الكل"
                  checked={allSelected}
                  onChange={handleToggleAll}
                  className="h-4 w-4 rounded border-input text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
                />
              </th>
            )}

            {columns.map((col) => (
              <th
                key={col.key}
                style={{ width: col.width }}
                className="px-3 py-2.5 text-start align-middle font-medium text-xs text-foreground/80"
              >
                {col.sortable ? (
                  <button
                    type="button"
                    onClick={() => handleSort(col.key)}
                    className="inline-flex items-center gap-1.5 hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded px-1 py-0.5 transition-colors font-medium"
                  >
                    <span>{col.label}</span>
                    {currentSort?.key === col.key ? (
                      currentSort.direction === 'asc' ? (
                        <ArrowUp className="h-3.5 w-3.5 text-primary" />
                      ) : (
                        <ArrowDown className="h-3.5 w-3.5 text-primary" />
                      )
                    ) : (
                      <ArrowUpDown className="h-3.5 w-3.5 opacity-40 hover:opacity-100" />
                    )}
                  </button>
                ) : (
                  <span>{col.label}</span>
                )}
              </th>
            ))}
          </tr>
        </thead>

        <tbody className="divide-y divide-border/50">
          {data.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length + (onSelectChange ? 1 : 0)}
                className="py-8 text-center text-sm text-muted-foreground"
              >
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((row) => {
              const isSelected = selectedIds.includes(row.id);
              return (
                <tr
                  key={row.id}
                  onClick={() => onRowClick?.(row)}
                  className={cn(
                    'transition-colors',
                    onRowClick && 'cursor-pointer hover:bg-muted/40',
                    isSelected && 'bg-primary/5'
                  )}
                >
                  {onSelectChange && (
                    <td
                      className="w-10 px-3 py-2.5 text-start align-middle"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        aria-label={`تحديد ${row.id}`}
                        checked={isSelected}
                        onChange={() => handleToggleRow(row.id)}
                        className="h-4 w-4 rounded border-input text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
                      />
                    </td>
                  )}

                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className="px-3 py-2.5 text-start align-middle text-sm text-foreground"
                    >
                      {col.render
                        ? col.render((row as Record<string, unknown>)[col.key], row)
                        : String((row as Record<string, unknown>)[col.key] ?? '')}
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
