'use client';

import type * as React from 'react';
import { ArrowUpDown, ChevronDown, Layers, LayoutGrid, List, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { OdooViewType } from '@/components/odoo/ViewSwitcher';

export interface QuickFilterOption {
  id: string;
  label: string;
  count?: number;
}

export interface SortOption {
  value: string;
  label: string;
}

export interface GroupByToggle {
  label: string;
  active: boolean;
  onToggle: () => void;
}

export interface ListPageToolbarProps {
  search?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  quickFilters?: readonly QuickFilterOption[];
  activeQuickFilter?: string;
  onQuickFilterChange?: (id: string) => void;
  filtersSlot?: React.ReactNode;
  groupByToggle?: GroupByToggle;
  sortOptions?: readonly SortOption[];
  sortValue?: string;
  onSortChange?: (value: string) => void;
  viewMode?: OdooViewType;
  onViewModeChange?: (view: OdooViewType) => void;
  availableViews?: OdooViewType[];
  actionsSlot?: React.ReactNode;
  className?: string;
}

const VIEW_BUTTONS: { type: 'list' | 'kanban'; label: string; icon: typeof List }[] = [
  { type: 'list', label: 'عرض الجدول', icon: List },
  { type: 'kanban', label: 'عرض البطاقات', icon: LayoutGrid },
];

/** Toolbar header inside ListPageCard: search & quick filter pills on start; sort & view mode on end. */
export function ListPageToolbar({
  search,
  onSearchChange,
  searchPlaceholder = 'بحث…',
  quickFilters,
  activeQuickFilter,
  onQuickFilterChange,
  filtersSlot,
  groupByToggle,
  sortOptions,
  sortValue,
  onSortChange,
  viewMode,
  onViewModeChange,
  availableViews = ['list', 'kanban'],
  actionsSlot,
  className,
}: ListPageToolbarProps) {
  const showViewToggle = Boolean(onViewModeChange && viewMode && availableViews.length > 1);

  return (
    <div
      className={cn(
        'p-3.5 sm:p-4 border-b border-slate-100 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-white',
        className,
      )}
    >
      {/* Start side: Search & Quick Filter Pills */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 min-w-0">
        {onSearchChange && (
          <div className="relative flex-1 max-w-md min-w-[200px]">
            <Search
              aria-hidden="true"
              className="absolute start-3.5 top-1/2 -translate-y-1/2 size-4 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={search ?? ''}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="w-full h-9 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white ps-9 pe-8 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 shadow-2xs transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="مسح البحث"
                className="absolute end-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md p-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
              >
                <X aria-hidden="true" className="size-3.5" />
              </button>
            )}
          </div>
        )}

        {quickFilters && quickFilters.length > 0 && onQuickFilterChange && (
          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0 sm:flex-wrap shrink-0"
            role="group"
            aria-label="تصفية سريعة"
          >
            {quickFilters.map((tab) => {
              const active = activeQuickFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onQuickFilterChange(tab.id)}
                  aria-pressed={active}
                  className={cn(
                    'inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors duration-150',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400',
                    active
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'bg-slate-100/90 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900',
                  )}
                >
                  <span>{tab.label}</span>
                  {typeof tab.count === 'number' && (
                    <span
                      className={cn(
                        'rounded-md px-1.5 py-0.2 text-[10px] tabular-nums',
                        active ? 'bg-primary-foreground/15 text-primary-foreground' : 'bg-white text-slate-500',
                      )}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* End side: Filters, Group By, Sort, extra actions, and View Mode */}
      <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
        {filtersSlot}
        {actionsSlot}

        {groupByToggle && (
          <button
            type="button"
            onClick={groupByToggle.onToggle}
            aria-pressed={groupByToggle.active}
            className={cn(
              'inline-flex items-center gap-1.5 h-9 rounded-xl border px-3 text-xs font-semibold transition-colors shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400',
              groupByToggle.active
                ? 'border-slate-800 bg-slate-100 text-slate-900'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
            )}
          >
            <Layers aria-hidden="true" className="size-3.5 text-slate-500" />
            <span>{groupByToggle.label}</span>
          </button>
        )}

        {sortOptions && sortOptions.length > 0 && onSortChange && (
          <div className="relative">
            <ArrowUpDown
              aria-hidden="true"
              className="absolute start-3 top-1/2 -translate-y-1/2 size-3.5 text-slate-400 pointer-events-none"
            />
            <select
              value={sortValue}
              onChange={(e) => onSortChange(e.target.value)}
              aria-label="ترتيب النتائج"
              className="appearance-none h-9 rounded-xl border border-slate-200 bg-white ps-8 pe-8 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shadow-2xs focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 transition-colors"
            >
              {sortOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown
              aria-hidden="true"
              className="absolute end-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400 pointer-events-none"
            />
          </div>
        )}

        {showViewToggle && (
          <div
            role="group"
            aria-label="نمط العرض"
            className="inline-flex items-center gap-0.5 rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 shadow-2xs"
          >
            {VIEW_BUTTONS.filter((b) => availableViews.includes(b.type)).map(
              ({ type, label, icon: Icon }) => {
                const active = viewMode === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => onViewModeChange?.(type)}
                    aria-label={label}
                    aria-pressed={active}
                    title={label}
                    className={cn(
                      'rounded-lg p-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400',
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800 hover:bg-white/50',
                    )}
                  >
                    <Icon aria-hidden="true" className="size-4" />
                  </button>
                );
              },
            )}
          </div>
        )}
      </div>
    </div>
  );
}
