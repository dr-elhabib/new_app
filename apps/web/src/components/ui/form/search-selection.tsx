'use client';

import { SearchSelectionDropdown } from './SearchSelectionDropdown';
import { SearchSelectionPills } from './SearchSelectionPills';
import {
  type SearchSelectionCategory,
  type SearchSelectionMode,
  type SearchSelectionOption,
  type SearchSelectionProps,
  type SearchSelectionValue,
  type SearchSelectionValueFor,
} from './search-selection.types';
import { useSearchSelection } from './use-search-selection';

export type {
  SearchSelectionCategory,
  SearchSelectionMode,
  SearchSelectionOption,
  SearchSelectionProps,
  SearchSelectionValue,
  SearchSelectionValueFor,
};

/**
 * Searchable single/multi-select supporting both dropdown combobox and inline pills variants.
 */
export function SearchSelection<T = unknown, M extends SearchSelectionMode = 'single'>({
  mode: modeProp,
  variant = 'dropdown',
  value,
  onChange,
  searchEndpoint,
  searchParam = 'q',
  extraParams,
  mapItem,
  onSearch,
  options: staticOptions,
  loadInitial = true,
  placeholder = 'اختر من القائمة…',
  searchPlaceholder = 'ابحث هنا…',
  noResultsText = 'لا توجد نتائج مطابقة للبحث',
  loadingText = 'جاري البحث…',
  emptyText = 'لا توجد عناصر متاحة',
  disabled = false,
  readOnly = false,
  clearable = true,
  debounceMs = 280,
  maxDropdownHeight = 'max-h-60',
  dropdownPlacement = 'auto',
  hideTags = false,
  maxVisibleTags = 3,
  className,
  categories,
  renderOption,
  renderTag,
}: SearchSelectionProps<T, M>) {
  const mode: SearchSelectionMode = modeProp ?? 'single';
  const emitChange = onChange as
    | ((
        val: SearchSelectionValue,
        selectedOption?: SearchSelectionOption<T> | SearchSelectionOption<T>[],
      ) => void)
    | undefined;

  const state = useSearchSelection<T>({
    mode,
    variant,
    value,
    onChange: emitChange,
    searchEndpoint,
    searchParam,
    extraParams,
    mapItem,
    onSearch,
    staticOptions,
    loadInitial,
    disabled,
    readOnly,
    debounceMs,
    maxVisibleTags,
    categories,
  });

  if (variant === 'pills') {
    return (
      <SearchSelectionPills
        state={state}
        mode={mode}
        searchPlaceholder={searchPlaceholder}
        noResultsText={noResultsText}
        loadingText={loadingText}
        emptyText={emptyText}
        disabled={disabled}
        maxDropdownHeight={maxDropdownHeight}
        className={className}
        categories={categories}
      />
    );
  }

  return (
    <SearchSelectionDropdown
      state={state}
      mode={mode}
      placeholder={placeholder}
      searchPlaceholder={searchPlaceholder}
      noResultsText={noResultsText}
      loadingText={loadingText}
      emptyText={emptyText}
      disabled={disabled}
      readOnly={readOnly}
      clearable={clearable}
      maxDropdownHeight={maxDropdownHeight}
      dropdownPlacement={dropdownPlacement}
      hideTags={hideTags}
      className={className}
      categories={categories}
      renderOption={renderOption}
      renderTag={renderTag}
    />
  );
}
