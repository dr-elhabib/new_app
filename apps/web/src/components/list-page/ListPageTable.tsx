'use client';

import * as React from 'react';
import { AlertCircle, ArrowDown, ArrowUp, ArrowUpDown, Inbox } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ListPageColumn<T> {
  key: string;
  label: string;
  sortable?: boolean;
  width?: string;
  headerClassName?: string;
  cellClassName?: string;
  render: (item: T) => React.ReactNode;
}

export interface ListPageGroup<T> {
  key: string;
  label: string;
  badge?: string;
  items: T[];
}

export interface ListPageTableProps<T> {
  columns: ListPageColumn<T>[];
  items: T[];
  groups?: ListPageGroup<T>[];
  getRowKey: (item: T) => string | number;
  loading?: boolean;
  loadingMessage?: string;
  emptyMessage?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  error?: string | null;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  onSort?: (key: string, direction: 'asc' | 'desc') => void;
  onRowClick?: (item: T) => void;
  selectedIds?: (string | number)[];
  onSelectChange?: (ids: (string | number)[]) => void;
  className?: string;
}

const SKELETON_ROWS = [0, 1, 2, 3, 4];

/** Generic RTL-safe data table for ListPageCard with skeleton loading, error, empty, sort, and selection states. */
export function ListPageTable<T>({
  columns,
  items,
  groups,
  getRowKey,
  loading = false,
  loadingMessage = 'جاري التحميل…',
  emptyMessage = 'لا توجد بيانات مطابقة لشروط البحث',
  emptyDescription,
  emptyAction,
  error,
  sortBy,
  sortOrder,
  onSort,
  onRowClick,
  selectedIds = [],
  onSelectChange,
  className,
}: ListPageTableProps<T>) {
  const masterCheckboxRef = React.useRef<HTMLInputElement>(null);

  const rowKeys = items.map(getRowKey);
  const allSelected = rowKeys.length > 0 && rowKeys.every((k) => selectedIds.includes(k));
  const someSelected = !allSelected && rowKeys.some((k) => selectedIds.includes(k));

  React.useEffect(() => {
    if (masterCheckboxRef.current) {
      masterCheckboxRef.current.indeterminate = someSelected;
    }
  }, [someSelected]);

  const handleToggleAll = () => {
    if (!onSelectChange) return;
    onSelectChange(allSelected ? [] : rowKeys);
  };

  const handleToggleRow = (key: string | number) => {
    if (!onSelectChange) return;
    if (selectedIds.includes(key)) {
      onSelectChange(selectedIds.filter((id) => id !== key));
    } else {
      onSelectChange([...selectedIds, key]);
    }
  };

  const handleSort = (key: string) => {
    if (!onSort) return;
    const nextDir: 'asc' | 'desc' = sortBy === key && sortOrder === 'asc' ? 'desc' : 'asc';
    onSort(key, nextDir);
  };

  const colSpan = columns.length + (onSelectChange ? 1 : 0);

  const renderRow = (item: T) => {
    const key = getRowKey(item);
    const isSelected = selectedIds.includes(key);
    return (
      <tr
        key={key}
        onClick={onRowClick ? () => onRowClick(item) : undefined}
        className={cn(
          'hover:bg-slate-50/80 transition-colors group',
          onRowClick && 'cursor-pointer',
          isSelected && 'bg-blue-50/40 hover:bg-blue-50/60',
        )}
      >
        {onSelectChange && (
          <td
            className="w-10 py-3.5 px-4 text-start align-middle"
            onClick={(e) => e.stopPropagation()}
          >
            <input
              type="checkbox"
              aria-label={`تحديد ${key}`}
              checked={isSelected}
              onChange={() => handleToggleRow(key)}
              className="size-4 rounded border-slate-300 text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
            />
          </td>
        )}
        {columns.map((col) => (
          <td key={col.key} className={cn('py-3.5 px-4', col.cellClassName)}>
            {col.render(item)}
          </td>
        ))}
      </tr>
    );
  };

  return (
    <div className={cn('overflow-x-auto', className)} aria-busy={loading ? 'true' : undefined}>
      <table className="w-full text-start border-collapse">
        <thead>
          <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold text-slate-600">
            {onSelectChange && (
              <th className="w-10 py-3 px-4 text-start align-middle">
                <input
                  ref={masterCheckboxRef}
                  type="checkbox"
                  aria-label="تحديد الكل"
                  checked={allSelected}
                  onChange={handleToggleAll}
                  className="size-4 rounded border-slate-300 text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                />
              </th>
            )}
            {columns.map((col) => {
              const isSorted = sortBy === col.key;
              const ariaSort =
                col.sortable && onSort
                  ? isSorted
                    ? sortOrder === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                  : undefined;

              return (
                <th
                  key={col.key}
                  style={{ width: col.width }}
                  aria-sort={ariaSort}
                  className={cn('py-3 px-4 text-start font-semibold whitespace-nowrap', col.headerClassName)}
                >
                  {col.sortable && onSort ? (
                    <button
                      type="button"
                      onClick={() => handleSort(col.key)}
                      className="inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 -mx-1 hover:bg-slate-200/50 hover:text-slate-900 transition-colors font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                    >
                      <span>{col.label}</span>
                      {isSorted ? (
                        sortOrder === 'asc' ? (
                          <ArrowUp aria-hidden="true" className="size-3.5 text-slate-800" />
                        ) : (
                          <ArrowDown aria-hidden="true" className="size-3.5 text-slate-800" />
                        )
                      ) : (
                        <ArrowUpDown aria-hidden="true" className="size-3 text-slate-400" />
                      )}
                    </button>
                  ) : (
                    col.label
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-xs bg-white">
          {error ? (
            <tr>
              <td colSpan={colSpan} className="py-12 px-4 text-center">
                <div className="inline-flex flex-col items-center gap-2 text-red-600">
                  <AlertCircle aria-hidden="true" className="size-6 opacity-80" />
                  <span className="font-medium text-xs sm:text-sm">{error}</span>
                </div>
              </td>
            </tr>
          ) : loading ? (
            <>
              <tr className="sr-only">
                <td colSpan={colSpan}>{loadingMessage}</td>
              </tr>
              {SKELETON_ROWS.map((rowIdx) => (
                <tr key={rowIdx} aria-hidden="true">
                  {onSelectChange && (
                    <td className="py-3.5 px-4">
                      <div className="size-4 rounded bg-slate-100 animate-pulse" />
                    </td>
                  )}
                  {columns.map((col, colIdx) => (
                    <td key={col.key} className="py-3.5 px-4">
                      <div
                        className={cn(
                          'h-4 rounded-md bg-slate-100 animate-pulse',
                          colIdx === 0 ? 'w-36' : colIdx === columns.length - 1 ? 'w-16' : 'w-24',
                        )}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </>
          ) : items.length === 0 ? (
            <tr>
              <td colSpan={colSpan} className="py-14 px-4 text-center">
                <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto">
                  <span className="size-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
                    <Inbox aria-hidden="true" className="size-5" />
                  </span>
                  <p className="text-sm font-semibold text-slate-700">{emptyMessage}</p>
                  {emptyDescription && (
                    <p className="text-xs text-slate-400">{emptyDescription}</p>
                  )}
                  {emptyAction && <div className="mt-2">{emptyAction}</div>}
                </div>
              </td>
            </tr>
          ) : groups && groups.length > 0 ? (
            groups.map((group) => (
              <React.Fragment key={group.key}>
                <tr className="bg-slate-50/90 border-y border-slate-200/70">
                  <td colSpan={colSpan} className="py-2.5 px-4">
                    <div className="flex items-center gap-2">
                      {group.badge && (
                        <span className="inline-flex items-center rounded-md bg-[#1E293B] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                          {group.badge}
                        </span>
                      )}
                      <span className="text-xs font-bold text-slate-800">{group.label}</span>
                      <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                        ({group.items.length})
                      </span>
                    </div>
                  </td>
                </tr>
                {group.items.map(renderRow)}
              </React.Fragment>
            ))
          ) : (
            items.map(renderRow)
          )}
        </tbody>
      </table>
    </div>
  );
}
