'use client';

import * as React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { OdooHandle } from './OdooHandle';

export interface OdooOne2ManyColumn {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'select' | 'boolean' | 'date';
  options?: Array<{ value: string; label: string }>;
  width?: string;
}

export interface OdooOne2ManyListProps {
  columns: OdooOne2ManyColumn[];
  rows: Array<Record<string, unknown> & { id: string }>;
  onChange: (rows: Array<Record<string, unknown> & { id: string }>) => void;
  onAdd?: () => Record<string, unknown> & { id: string };
  readOnly?: boolean;
  addLabel?: string;
  reorderable?: boolean;
  className?: string;
}

export function OdooOne2ManyList({
  columns,
  rows,
  onChange,
  onAdd,
  readOnly = false,
  addLabel = 'إضافة سطر',
  reorderable = false,
  className,
}: OdooOne2ManyListProps) {
  const [editingCell, setEditingCell] = React.useState<{
    rowId: string;
    key: string;
    value: string | number | readonly string[] | undefined;
  } | null>(null);

  const handleAdd = () => {
    if (readOnly) return;
    const newRow = onAdd
      ? onAdd()
      : { id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}` };
    onChange([...rows, newRow]);
  };

  const handleDelete = (id: string) => {
    if (readOnly) return;
    onChange(rows.filter((r) => r.id !== id));
  };

  const commitEdit = (rowId: string, key: string, value: unknown) => {
    const updated = rows.map((row) => {
      if (row.id === rowId) {
        return { ...row, [key]: value };
      }
      return row;
    });
    onChange(updated);
    setEditingCell(null);
  };

  const handleMove = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= rows.length) return;
    const updated = [...rows];
    const item = updated[index]!;
    updated.splice(index, 1);
    updated.splice(targetIndex, 0, item);
    onChange(updated);
  };

  return (
    <div
      className={cn(
        'w-full rounded-md border border-border/80 overflow-hidden bg-background',
        className
      )}
    >
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-start border-collapse">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold text-xs">
              {reorderable && !readOnly && <th className="w-8 px-2 py-2" />}
              {columns.map((col) => (
                <th
                  key={col.key}
                  style={{ width: col.width }}
                  className="px-3 py-2 text-start font-medium"
                >
                  {col.label}
                </th>
              ))}
              {!readOnly && <th className="w-10 px-2 py-2" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {rows.map((row, index) => (
              <tr
                key={row.id}
                className="hover:bg-muted/30 transition-colors group"
              >
                {reorderable && !readOnly && (
                  <td className="px-2 py-1.5 text-center">
                    <OdooHandle
                      onMoveUp={() => handleMove(index, 'up')}
                      onMoveDown={() => handleMove(index, 'down')}
                    />
                  </td>
                )}
                {columns.map((col) => {
                  const isEditing =
                    editingCell?.rowId === row.id && editingCell?.key === col.key;
                  const val = row[col.key];

                  return (
                    <td
                      key={col.key}
                      onClick={() =>
                        !readOnly &&
                        !isEditing &&
                        setEditingCell({
                          rowId: row.id,
                          key: col.key,
                          value: (val as string | number | undefined) ?? '',
                        })
                      }
                      className="px-3 py-1.5 cursor-pointer text-foreground"
                    >
                      {isEditing && !readOnly ? (
                        col.type === 'number' ? (
                          <input
                            type="number"
                            autoFocus
                            value={editingCell.value}
                            onChange={(e) =>
                              setEditingCell({
                                ...editingCell,
                                value:
                                  e.target.value === '' ? '' : Number(e.target.value),
                              })
                            }
                            onBlur={() => commitEdit(row.id, col.key, editingCell.value)}
                            onKeyDown={(e) =>
                              e.key === 'Enter' &&
                              commitEdit(row.id, col.key, editingCell.value)
                            }
                            className="w-full px-2 py-0.5 text-sm rounded border border-ring bg-background focus:outline-none focus:ring-1 focus:ring-ring font-mono"
                          />
                        ) : col.type === 'select' ? (
                          <select
                            autoFocus
                            value={editingCell.value}
                            onChange={(e) =>
                              commitEdit(row.id, col.key, e.target.value)
                            }
                            onBlur={() => commitEdit(row.id, col.key, editingCell.value)}
                            className="w-full px-2 py-0.5 text-sm rounded border border-ring bg-background focus:outline-none focus:ring-1 focus:ring-ring"
                          >
                            <option value="">اختر...</option>
                            {col.options?.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            autoFocus
                            value={editingCell.value}
                            onChange={(e) =>
                              setEditingCell({
                                ...editingCell,
                                value: e.target.value,
                              })
                            }
                            onBlur={() => commitEdit(row.id, col.key, editingCell.value)}
                            onKeyDown={(e) =>
                              e.key === 'Enter' &&
                              commitEdit(row.id, col.key, editingCell.value)
                            }
                            className="w-full px-2 py-0.5 text-sm rounded border border-ring bg-background focus:outline-none focus:ring-1 focus:ring-ring"
                          />
                        )
                      ) : (
                        <div className="min-h-[1.5rem] flex items-center">
                          {col.type === 'select'
                            ? col.options?.find((o) => o.value === val)?.label || (typeof val === 'string' || typeof val === 'number' ? String(val) : '—')
                            : val !== null && val !== undefined && val !== ''
                              ? String(val)
                              : <span className="text-muted-foreground/40">—</span>}
                        </div>
                      )}
                    </td>
                  );
                })}
                {!readOnly && (
                  <td className="px-2 py-1.5 text-center">
                    <button
                      type="button"
                      onClick={() => handleDelete(row.id)}
                      aria-label="حذف السطر"
                      className="p-1 rounded text-muted-foreground/60 hover:text-destructive hover:bg-destructive/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring opacity-0 group-hover:opacity-100 focus:opacity-100"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={columns.length + (reorderable ? 1 : 0) + (readOnly ? 0 : 1)}
                  className="px-4 py-6 text-center text-xs text-muted-foreground"
                >
                  لا توجد أسطر مسجلة
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {!readOnly && (
        <div className="p-2 border-t border-border/50 bg-muted/10">
          <button
            type="button"
            onClick={handleAdd}
            className={cn(
              'inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary/80',
              'transition-colors py-1 px-2 rounded hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
            )}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{addLabel}</span>
          </button>
        </div>
      )}
    </div>
  );
}
