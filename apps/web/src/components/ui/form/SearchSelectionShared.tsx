'use client';

import type * as React from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SearchSelectionCategory } from './search-selection.types';

export interface SearchBoxProps {
  inputRef?: React.RefObject<HTMLInputElement | null>;
  value: string;
  onChange: (value: string) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  placeholder: string;
  isLoading: boolean;
  ariaActiveDescendant?: string;
  heightClass?: string;
}

/** Shared search input with loading indicator and clear button for Dropdown & Pills variants. */
export function SearchBox({
  inputRef,
  value,
  onChange,
  onKeyDown,
  placeholder,
  isLoading,
  ariaActiveDescendant,
  heightClass = 'h-8.5',
}: SearchBoxProps) {
  return (
    <div
      className={cn(
        'flex items-center gap-2.5 w-full rounded-xl border border-input bg-background px-3 shadow-2xs focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/15 transition-colors',
        heightClass,
      )}
    >
      <Search className="h-4 w-4 text-muted-foreground/70 shrink-0 pointer-events-none" />
      <input
        ref={inputRef}
        type="text"
        role="searchbox"
        autoComplete="off"
        spellCheck={false}
        aria-activedescendant={ariaActiveDescendant}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        aria-label={placeholder}
        className="flex-1 min-w-0 h-full bg-transparent border-0 p-0 text-xs text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-0"
      />
      {isLoading ? (
        <Loader2 className="h-3.5 w-3.5 text-muted-foreground animate-spin shrink-0" />
      ) : (
        value && (
          <button
            type="button"
            aria-label="مسح البحث"
            onClick={() => {
              onChange('');
              inputRef?.current?.focus();
            }}
            className="h-5 w-5 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )
      )}
    </div>
  );
}

export interface CategoryChipsProps<T> {
  categories: Array<SearchSelectionCategory<T>>;
  activeCategory: string;
  onSelectCategory: (key: string) => void;
  totalCount?: number;
  compact?: boolean;
}

/** Shared category filter chips for Dropdown & Pills variants. */
export function CategoryChips<T>({
  categories,
  activeCategory,
  onSelectCategory,
  totalCount,
  compact = false,
}: CategoryChipsProps<T>) {
  const baseClass = compact
    ? 'px-2 py-0.5 rounded-md text-[10px] font-semibold transition-colors border focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring'
    : 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

  return (
    <>
      <button
        type="button"
        onClick={() => onSelectCategory('ALL')}
        className={cn(
          baseClass,
          activeCategory === 'ALL'
            ? 'bg-primary text-primary-foreground border-primary shadow-xs'
            : 'bg-background text-muted-foreground border-input hover:bg-muted/60 hover:text-foreground',
        )}
      >
        <span>الكل</span>
        {typeof totalCount === 'number' && (
          <span className="opacity-75 text-[10px]">({totalCount})</span>
        )}
      </button>
      {categories.map((cat) => (
        <button
          key={cat.key}
          type="button"
          onClick={() => onSelectCategory(cat.key)}
          className={cn(
            baseClass,
            activeCategory === cat.key
              ? 'bg-primary text-primary-foreground border-primary shadow-xs'
              : 'bg-background text-muted-foreground border-input hover:bg-muted/60 hover:text-foreground',
          )}
        >
          <span>{cat.label}</span>
        </button>
      ))}
    </>
  );
}

export interface EmptyOptionsProps {
  searchQuery: string;
  noResultsText: string;
  emptyText: string;
  onClearSearch: () => void;
}

/** Shared empty state with search reset button for Dropdown & Pills variants. */
export function EmptyOptions({
  searchQuery,
  noResultsText,
  emptyText,
  onClearSearch,
}: EmptyOptionsProps) {
  return (
    <div className="py-6 px-3 text-center space-y-2">
      <div className="w-8 h-8 rounded-full bg-muted/60 text-muted-foreground flex items-center justify-center mx-auto">
        <Search aria-hidden="true" className="w-4 h-4" />
      </div>
      <p className="text-xs text-muted-foreground">
        {searchQuery ? noResultsText : emptyText}
      </p>
      {searchQuery && (
        <button
          type="button"
          onClick={onClearSearch}
          className="text-xs text-primary font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
        >
          مسح البحث
        </button>
      )}
    </div>
  );
}
