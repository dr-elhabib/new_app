import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { lookupService } from '@/services/lookup.service';
import {
  defaultMapItem,
  type SearchSelectionCategory,
  type SearchSelectionMode,
  type SearchSelectionOption,
  type SearchSelectionValue,
} from './search-selection.types';

export interface UseSearchSelectionParams<T> {
  mode: SearchSelectionMode;
  variant: 'dropdown' | 'pills';
  value?: string | number | (string | number)[];
  onChange?: (
    value: SearchSelectionValue,
    selectedOption?: SearchSelectionOption<T> | SearchSelectionOption<T>[],
  ) => void;
  searchEndpoint?: string;
  searchParam: string;
  extraParams?: Record<string, string | number | boolean | undefined | null>;
  mapItem?: (item: T) => SearchSelectionOption<T>;
  onSearch?: (query: string) => Promise<SearchSelectionOption<T>[]>;
  staticOptions?: SearchSelectionOption<T>[];
  loadInitial: boolean;
  disabled: boolean;
  readOnly: boolean;
  debounceMs: number;
  maxVisibleTags: number;
  categories?: Array<SearchSelectionCategory<T>>;
}

function filterStaticOptions<T>(
  options: SearchSelectionOption<T>[],
  query: string,
): SearchSelectionOption<T>[] {
  const q = query.trim().toLowerCase();
  if (!q) return options;
  return options.filter(
    (opt) =>
      opt.label.toLowerCase().includes(q) ||
      (opt.badge && opt.badge.toLowerCase().includes(q)) ||
      (opt.description && opt.description.toLowerCase().includes(q)),
  );
}

/** Encapsulates SearchSelection async/static search, caching, selection, and keyboard navigation. */
export function useSearchSelection<T>({
  mode,
  variant,
  value,
  onChange,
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
}: UseSearchSelectionParams<T>) {
  const componentId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('ALL');
  const [isLoading, setIsLoading] = useState(false);
  const [fetchedOptions, setFetchedOptions] = useState<SearchSelectionOption<T>[] | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);
  const requestIdRef = useRef(0);
  // Ref-backed cache avoids extra state copies and re-renders on every search result.
  const optionCacheRef = useRef<Map<string | number, SearchSelectionOption<T>>>(new Map());

  const isAsync = Boolean(onSearch || searchEndpoint);

  const selectedValues = useMemo<Array<string | number>>(() => {
    if (value === undefined || value === null) return [];
    return Array.isArray(value) ? value : [value];
  }, [value]);

  const selectedSet = useMemo(() => new Set(selectedValues), [selectedValues]);

  // Keep static options in the cache synchronously during render.
  if (staticOptions) {
    for (const opt of staticOptions) {
      optionCacheRef.current.set(opt.value, opt);
    }
  }

  const executeAsyncSearch = useCallback(
    async (query: string) => {
      const requestId = ++requestIdRef.current;
      setIsLoading(true);
      try {
        let results: SearchSelectionOption<T>[] = [];
        if (onSearch) {
          results = await onSearch(query);
        } else if (searchEndpoint) {
          const items = await lookupService.search<T>(searchEndpoint, {
            ...(query.trim() ? { [searchParam]: query.trim() } : {}),
            ...extraParams,
          });
          results = items.map(mapItem ?? defaultMapItem);
        }
        if (requestId === requestIdRef.current) {
          for (const opt of results) {
            optionCacheRef.current.set(opt.value, opt);
          }
          setFetchedOptions(results);
        }
      } catch {
        if (requestId === requestIdRef.current) {
          setFetchedOptions([]);
        }
      } finally {
        if (requestId === requestIdRef.current) {
          setIsLoading(false);
        }
      }
    },
    [onSearch, searchEndpoint, searchParam, extraParams, mapItem],
  );

  useEffect(() => {
    if (!isAsync) return;
    if (variant === 'dropdown' && !isOpen && !loadInitial) return;

    const timer = setTimeout(() => {
      void executeAsyncSearch(searchQuery);
    }, debounceMs);
    return () => clearTimeout(timer);
  }, [isAsync, searchQuery, isOpen, variant, loadInitial, debounceMs, executeAsyncSearch]);

  useEffect(() => {
    if (isAsync && loadInitial) {
      void executeAsyncSearch('');
    }
  }, [isAsync, loadInitial, executeAsyncSearch]);

  useEffect(() => {
    if (variant !== 'dropdown' || !isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        !dropdownRef.current?.contains(target)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, variant]);

  useEffect(() => {
    if (!isOpen || highlightedIndex < 0 || !listboxRef.current) return;
    const el = listboxRef.current.querySelector<HTMLElement>(
      `[id="${componentId}-opt-${highlightedIndex}"]`,
    );
    el?.scrollIntoView?.({ block: 'nearest' });
  }, [highlightedIndex, isOpen, componentId]);

  const baseOptions = useMemo(() => {
    if (isAsync) {
      if (fetchedOptions && fetchedOptions.length > 0) return fetchedOptions;
      if (!searchQuery.trim() && staticOptions) return staticOptions;
      return fetchedOptions ?? staticOptions ?? [];
    }
    return filterStaticOptions(staticOptions ?? [], searchQuery);
  }, [isAsync, fetchedOptions, staticOptions, searchQuery]);

  const displayedOptions = useMemo(() => {
    if (activeCategory === 'ASSIGNED') {
      return baseOptions.filter((opt) => selectedSet.has(opt.value));
    }
    if (activeCategory !== 'ALL' && categories) {
      const cat = categories.find((c) => c.key === activeCategory);
      if (cat) return baseOptions.filter(cat.filter);
    }
    return baseOptions;
  }, [baseOptions, activeCategory, categories, selectedSet]);

  const resolveOption = useCallback(
    (val: string | number): SearchSelectionOption<T> =>
      optionCacheRef.current.get(val) ?? { value: val, label: String(val) },
    [],
  );

  const handleSelect = useCallback(
    (option: SearchSelectionOption<T>) => {
      if (disabled || readOnly || option.disabled) return;
      optionCacheRef.current.set(option.value, option);

      if (mode === 'single') {
        onChange?.(option.value, option);
        setIsOpen(false);
        setSearchQuery('');
      } else {
        const nextValues = selectedSet.has(option.value)
          ? selectedValues.filter((v) => v !== option.value)
          : [...selectedValues, option.value];
        onChange?.(nextValues, nextValues.map(resolveOption));
      }
    },
    [disabled, readOnly, mode, onChange, selectedSet, selectedValues, resolveOption],
  );

  const handleRemoveValue = useCallback(
    (val: string | number, e?: React.MouseEvent) => {
      e?.stopPropagation();
      if (disabled || readOnly) return;
      if (mode === 'single') {
        onChange?.(null, undefined);
      } else {
        const nextValues = selectedValues.filter((v) => v !== val);
        onChange?.(nextValues, nextValues.map(resolveOption));
      }
    },
    [disabled, readOnly, mode, onChange, selectedValues, resolveOption],
  );

  const handleClearAll = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      if (disabled || readOnly) return;
      if (mode === 'single') onChange?.(null, undefined);
      else onChange?.([], []);
    },
    [disabled, readOnly, mode, onChange],
  );

  const handleSelectAllFiltered = useCallback(() => {
    if (disabled || readOnly || mode !== 'multiple') return;
    const nextSet = new Set(selectedValues);
    for (const opt of displayedOptions) {
      if (!opt.disabled) nextSet.add(opt.value);
    }
    const nextValues = Array.from(nextSet);
    onChange?.(nextValues, nextValues.map(resolveOption));
  }, [disabled, readOnly, mode, selectedValues, displayedOptions, onChange, resolveOption]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (disabled || readOnly) return;

      if (e.key === 'Backspace' && searchQuery === '' && mode === 'multiple' && selectedValues.length > 0) {
        const lastVal = selectedValues[selectedValues.length - 1];
        if (lastVal !== undefined) handleRemoveValue(lastVal);
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (!isOpen && variant === 'dropdown') {
          setIsOpen(true);
          setHighlightedIndex(0);
          return;
        }
        setHighlightedIndex((prev) => (prev < displayedOptions.length - 1 ? prev + 1 : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : displayedOptions.length - 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const target = displayedOptions[highlightedIndex] ?? displayedOptions[0];
        if (target) handleSelect(target);
      } else if (e.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    },
    [
      disabled,
      readOnly,
      searchQuery,
      mode,
      selectedValues,
      handleRemoveValue,
      isOpen,
      variant,
      displayedOptions,
      highlightedIndex,
      handleSelect,
    ],
  );

  const selectedOptionsList = useMemo(
    () => selectedValues.map(resolveOption),
    [selectedValues, resolveOption],
  );

  const visibleOptions = useMemo(() => {
    if (typeof maxVisibleTags === 'number' && maxVisibleTags > 0) {
      return selectedOptionsList.slice(0, maxVisibleTags);
    }
    return selectedOptionsList;
  }, [selectedOptionsList, maxVisibleTags]);

  const hiddenCount = selectedOptionsList.length - visibleOptions.length;
  const hiddenOptions = useMemo(
    () => (hiddenCount > 0 ? selectedOptionsList.slice(visibleOptions.length) : []),
    [selectedOptionsList, visibleOptions.length, hiddenCount],
  );

  return {
    componentId,
    isOpen,
    setIsOpen,
    searchQuery,
    setSearchQuery,
    activeCategory,
    setActiveCategory,
    isLoading,
    highlightedIndex,
    setHighlightedIndex,
    highlightedOptionId:
      isOpen && highlightedIndex >= 0 ? `${componentId}-opt-${highlightedIndex}` : undefined,
    containerRef,
    triggerRef,
    dropdownRef,
    inputRef,
    listboxRef,
    selectedValues,
    selectedSet,
    totalLoadedCount: fetchedOptions?.length ?? staticOptions?.length ?? 0,
    displayedOptions,
    selectedOptionsList,
    visibleOptions,
    hiddenCount,
    hiddenOptions,
    resolveOption,
    handleSelect,
    handleRemoveValue,
    handleClearAll,
    handleSelectAllFiltered,
    handleKeyDown,
  };
}
