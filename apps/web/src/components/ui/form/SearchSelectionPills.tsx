'use client';

import { Check, Plus, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SearchSelectionCategory, SearchSelectionMode } from './search-selection.types';
import { CategoryChips, EmptyOptions, SearchBox } from './SearchSelectionShared';
import type { useSearchSelection } from './use-search-selection';

export interface SearchSelectionPillsProps<T> {
  state: ReturnType<typeof useSearchSelection<T>>;
  mode: SearchSelectionMode;
  searchPlaceholder: string;
  noResultsText: string;
  loadingText: string;
  emptyText: string;
  disabled: boolean;
  maxDropdownHeight: string;
  className?: string;
  categories?: Array<SearchSelectionCategory<T>>;
}

/** Inline Pills / Cards variant of SearchSelection. */
export function SearchSelectionPills<T>({
  state,
  mode,
  searchPlaceholder,
  noResultsText,
  loadingText,
  emptyText,
  disabled,
  maxDropdownHeight,
  className,
  categories,
}: SearchSelectionPillsProps<T>) {
  const {
    searchQuery,
    setSearchQuery,
    activeCategory,
    setActiveCategory,
    isLoading,
    selectedValues,
    selectedSet,
    totalLoadedCount,
    displayedOptions,
    handleSelect,
    handleClearAll,
    handleSelectAllFiltered,
    handleKeyDown,
  } = state;

  return (
    <div
      className={cn(
        'rounded-2xl border border-border bg-card shadow-xs overflow-hidden transition-colors text-start',
        disabled && 'opacity-60 pointer-events-none',
        className,
      )}
      dir="rtl"
    >
      <div className="p-2.5 border-b border-border/80 bg-muted/20 space-y-2">
        <SearchBox
          value={searchQuery}
          onChange={setSearchQuery}
          onKeyDown={handleKeyDown}
          placeholder={searchPlaceholder}
          isLoading={isLoading}
          heightClass="h-9"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <CategoryChips
              categories={categories ?? []}
              activeCategory={activeCategory}
              onSelectCategory={setActiveCategory}
              totalCount={totalLoadedCount}
            />

            {mode === 'multiple' && (
              <button
                type="button"
                onClick={() => setActiveCategory('ASSIGNED')}
                className={cn(
                  'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  activeCategory === 'ASSIGNED'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs dark:bg-primary dark:text-primary-foreground dark:border-primary'
                    : 'bg-background text-muted-foreground border-input/80 hover:bg-muted/60 hover:text-foreground',
                )}
              >
                <span>المحددة</span>
                <span className="rounded-full px-1.5 py-0.2 text-[10px] font-bold font-mono bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                  {selectedValues.length}
                </span>
              </button>
            )}
          </div>

          {mode === 'multiple' && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSelectAllFiltered}
                className="text-[11px] font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
              >
                تحديد النتائج ({displayedOptions.length})
              </button>
              {selectedValues.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-destructive/80 hover:text-destructive hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                >
                  <RotateCcw className="h-2.5 w-2.5" />
                  <span>مسح الكل</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <div className={cn('p-3 overflow-y-auto space-y-2', maxDropdownHeight)}>
        {isLoading && displayedOptions.length === 0 ? (
          <div className="flex flex-wrap gap-2 py-2" aria-busy="true">
            <span className="sr-only">{loadingText}</span>
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                aria-hidden="true"
                className="h-8 w-28 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : displayedOptions.length === 0 ? (
          <EmptyOptions
            searchQuery={searchQuery}
            noResultsText={noResultsText}
            emptyText={emptyText}
            onClearSearch={() => setSearchQuery('')}
          />
        ) : (
          <div className="flex flex-wrap gap-2">
            {displayedOptions.map((opt) => {
              const selected = selectedSet.has(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleSelect(opt)}
                  aria-pressed={selected}
                  disabled={opt.disabled}
                  className={cn(
                    'group inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border transition-colors shadow-xs select-none active:scale-[0.98]',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
                    selected
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-primary dark:text-primary-foreground dark:border-primary'
                      : 'bg-background text-foreground border-border hover:bg-muted/60 hover:border-border/80 dark:bg-card',
                    opt.disabled && 'opacity-50 cursor-not-allowed',
                  )}
                >
                  {selected ? (
                    <Check className="h-3.5 w-3.5 stroke-[2.5] text-emerald-400 dark:text-emerald-300 shrink-0" />
                  ) : (
                    <Plus className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground shrink-0" />
                  )}

                  <span>{opt.label}</span>

                  {opt.badge && (
                    <span
                      className={cn(
                        'px-1.5 py-0.5 rounded-md font-mono text-[10px] font-medium',
                        selected
                          ? 'bg-white/15 text-white dark:bg-black/20'
                          : 'bg-muted text-muted-foreground',
                      )}
                    >
                      {opt.badge}
                    </span>
                  )}

                  {opt.description && (
                    <span
                      className={cn(
                        'text-[10px] font-normal opacity-75',
                        selected ? 'text-slate-300' : 'text-muted-foreground',
                      )}
                    >
                      ({opt.description})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="px-3.5 py-2 border-t border-border/70 bg-muted/15 flex items-center justify-between text-[11px] text-muted-foreground font-medium">
        <span>عرض {displayedOptions.length} عنصر</span>
        <span>
          {selectedValues.length > 0 ? (
            <span className="font-semibold text-foreground">
              تم تحديد {selectedValues.length} عنصر
            </span>
          ) : (
            'لم يتم تحديد أي عنصر'
          )}
        </span>
      </div>
    </div>
  );
}
