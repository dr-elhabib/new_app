'use client';

import type * as React from 'react';
import { AlertCircle, Inbox } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ListPageGroup } from './ListPageTable';

export interface ListPageKanbanProps<T> {
  items?: T[];
  groups?: ListPageGroup<T>[];
  getItemKey?: (item: T) => string | number;
  renderCard?: (item: T) => React.ReactNode;
  children?: React.ReactNode;
  loading?: boolean;
  loadingMessage?: string;
  emptyMessage?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  error?: string | null;
  gridClassName?: string;
  className?: string;
}

const SKELETON_CARDS = [0, 1, 2, 3, 4, 5];

/** Kanban / card-grid container inside ListPageCard with skeleton loading, error, and empty states. */
export function ListPageKanban<T>({
  items,
  groups,
  getItemKey,
  renderCard,
  children,
  loading = false,
  loadingMessage = 'جاري التحميل…',
  emptyMessage = 'لا توجد بيانات مطابقة لشروط البحث',
  emptyDescription,
  emptyAction,
  error,
  gridClassName = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4',
  className,
}: ListPageKanbanProps<T>) {
  if (error) {
    return (
      <div className={cn('p-12 text-center bg-white', className)}>
        <div className="inline-flex flex-col items-center gap-2 text-red-600">
          <AlertCircle aria-hidden="true" className="size-6 opacity-80" />
          <span className="font-medium text-xs sm:text-sm">{error}</span>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className={cn('p-4 bg-white', className)} aria-busy="true">
        <span className="sr-only">{loadingMessage}</span>
        <div className={gridClassName} aria-hidden="true">
          {SKELETON_CARDS.map((idx) => (
            <div
              key={idx}
              className="rounded-xl border border-slate-100 p-4 space-y-3 bg-white"
            >
              <div className="flex items-center justify-between">
                <div className="h-4 w-24 rounded bg-slate-100 animate-pulse" />
                <div className="h-5 w-14 rounded-full bg-slate-100 animate-pulse" />
              </div>
              <div className="h-4 w-3/4 rounded bg-slate-100 animate-pulse" />
              <div className="h-3 w-1/2 rounded bg-slate-100 animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (children) {
    return <div className={cn('p-4 bg-white', className)}>{children}</div>;
  }

  if (groups && groups.length > 0) {
    return (
      <div className={cn('p-4 bg-white space-y-6', className)}>
        {groups.map((group) => (
          <section key={group.key} className="space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              {group.badge && (
                <span className="inline-flex items-center rounded-md bg-[#1E293B] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                  {group.badge}
                </span>
              )}
              <h3 className="text-xs font-bold text-slate-800">{group.label}</h3>
              <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                ({group.items.length})
              </span>
            </div>
            <div className={gridClassName}>
              {group.items.map((item, idx) => (
                <div key={getItemKey ? getItemKey(item) : idx}>{renderCard?.(item)}</div>
              ))}
            </div>
          </section>
        ))}
      </div>
    );
  }

  if (!items || items.length === 0) {
    return (
      <div className={cn('p-14 text-center bg-white', className)}>
        <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto">
          <span className="size-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
            <Inbox aria-hidden="true" className="size-5" />
          </span>
          <p className="text-sm font-semibold text-slate-700">{emptyMessage}</p>
          {emptyDescription && <p className="text-xs text-slate-400">{emptyDescription}</p>}
          {emptyAction && <div className="mt-2">{emptyAction}</div>}
        </div>
      </div>
    );
  }

  return (
    <div className={cn('p-4 bg-white', className)}>
      <div className={gridClassName}>
        {items.map((item, idx) => (
          <div key={getItemKey ? getItemKey(item) : idx}>{renderCard?.(item)}</div>
        ))}
      </div>
    </div>
  );
}
