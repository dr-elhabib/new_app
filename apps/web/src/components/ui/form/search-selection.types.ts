import type * as React from 'react';

export type SearchSelectionMode = 'single' | 'multiple';

/** What `onChange` receives for a mode: an array in `multiple`, one value or `null` in `single`. */
export type SearchSelectionValueFor<M extends SearchSelectionMode> = M extends 'multiple'
  ? (string | number)[]
  : string | number | null;

/** Any value `onChange` can receive, across both modes. */
export type SearchSelectionValue = SearchSelectionValueFor<SearchSelectionMode>;

export interface SearchSelectionOption<T = unknown> {
  value: string | number;
  label: string;
  description?: string;
  badge?: string;
  badgeTone?: 'default' | 'brand' | 'amber' | 'emerald' | 'blue' | 'purple' | 'muted';
  icon?: React.ReactNode;
  disabled?: boolean;
  raw?: T;
}

export interface SearchSelectionCategory<T = unknown> {
  key: string;
  label: string;
  filter: (opt: SearchSelectionOption<T>) => boolean;
}

export interface SearchSelectionProps<T = unknown, M extends SearchSelectionMode = 'single'> {
  mode?: M;
  variant?: 'dropdown' | 'pills';
  value?: string | number | (string | number)[];
  onChange?: (
    value: SearchSelectionValueFor<M>,
    selectedOption?: SearchSelectionOption<T> | SearchSelectionOption<T>[],
  ) => void;
  searchEndpoint?: string;
  searchParam?: string;
  extraParams?: Record<string, string | number | boolean | undefined | null>;
  mapItem?: (item: T) => SearchSelectionOption<T>;
  onSearch?: (query: string) => Promise<SearchSelectionOption<T>[]>;
  options?: SearchSelectionOption<T>[];
  loadInitial?: boolean;
  placeholder?: string;
  searchPlaceholder?: string;
  noResultsText?: string;
  loadingText?: string;
  emptyText?: string;
  disabled?: boolean;
  readOnly?: boolean;
  clearable?: boolean;
  debounceMs?: number;
  maxDropdownHeight?: string;
  dropdownPlacement?: 'auto' | 'top' | 'bottom';
  hideTags?: boolean;
  maxVisibleTags?: number;
  className?: string;
  categories?: Array<SearchSelectionCategory<T>>;
  renderOption?: (option: SearchSelectionOption<T>, isSelected: boolean) => React.ReactNode;
  renderTag?: (option: SearchSelectionOption<T>, onRemove: () => void) => React.ReactNode;
}

export const TONE_STYLES: Record<string, string> = {
  default: 'bg-muted text-muted-foreground',
  brand: 'bg-primary/10 text-primary dark:bg-primary/20',
  amber: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  emerald: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400',
  blue: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
  purple: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400',
  muted: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
};

function pickString(v: unknown): string | undefined {
  return typeof v === 'string' ? v : undefined;
}

function pickKey(v: unknown): string | number | undefined {
  return typeof v === 'string' || typeof v === 'number' ? v : undefined;
}

/** Default mapping for endpoint results when no `mapItem` is given. */
export function defaultMapItem<T>(item: T): SearchSelectionOption<T> {
  const r: Record<string, unknown> =
    typeof item === 'object' && item !== null ? (item as Record<string, unknown>) : {};
  return {
    value: pickKey(r.id) ?? pickKey(r.code) ?? pickKey(r.value) ?? String(item),
    label:
      pickString(r.nameAr) ??
      pickString(r.fullName) ??
      pickString(r.name) ??
      pickString(r.label) ??
      pickString(r.code) ??
      String(item),
    description:
      pickString(r.description) ?? pickString(r.specialtyNameAr) ?? pickString(r.subjectNameAr),
    badge: pickString(r.code),
    raw: item,
  };
}
