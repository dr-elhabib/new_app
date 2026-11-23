'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Loader2, Plus, RotateCcw, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { apiFetch } from '@/lib/api';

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

export interface SearchSelectionProps<T = unknown> {
  // Mode & Variant
  mode?: 'single' | 'multiple';
  variant?: 'dropdown' | 'pills';

  // Value & Change Handlers
  value?: string | number | (string | number)[];
  onChange?: (
    value: any,
    selectedOption?: SearchSelectionOption<T> | SearchSelectionOption<T>[],
  ) => void;

  // Backend Search Configuration
  searchEndpoint?: string;
  searchParam?: string;
  extraParams?: Record<string, string | number | boolean | undefined | null>;
  mapItem?: (item: T) => SearchSelectionOption<T>;
  onSearch?: (query: string) => Promise<SearchSelectionOption<T>[]>;

  // Static / Preloaded Options
  options?: SearchSelectionOption<T>[];
  loadInitial?: boolean;

  // Texts & Placeholders
  placeholder?: string;
  searchPlaceholder?: string;
  noResultsText?: string;
  loadingText?: string;
  emptyText?: string;

  // Behavior & Layout
  disabled?: boolean;
  readOnly?: boolean;
  clearable?: boolean;
  debounceMs?: number;
  maxDropdownHeight?: string;
  maxVisibleTags?: number;
  className?: string;

  // Filter Categories / Grouping (especially useful in variant="pills")
  categories?: Array<{ key: string; label: string; filter: (opt: SearchSelectionOption<T>) => boolean }>;

  // Custom Rendering
  renderOption?: (option: SearchSelectionOption<T>, isSelected: boolean) => React.ReactNode;
  renderTag?: (option: SearchSelectionOption<T>, onRemove: () => void) => React.ReactNode;
}

const toneStyles: Record<string, string> = {
  default: 'bg-muted text-muted-foreground',
  brand: 'bg-primary/10 text-primary dark:bg-primary/20',
  amber: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  emerald: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400',
  blue: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
  purple: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400',
  muted: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
};

export function SearchSelection<T = unknown>({
  mode = 'single',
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
  maxVisibleTags = 3,
  className,
  categories,
  renderOption,
  renderTag,
}: SearchSelectionProps<T>) {
  const componentId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('ALL');
  const [isLoading, setIsLoading] = useState(false);
  const [fetchedOptions, setFetchedOptions] = useState<SearchSelectionOption<T>[]>([]);
  const [cachedOptionsMap, setCachedOptionsMap] = useState<Map<string | number, SearchSelectionOption<T>>>(
    new Map(),
  );
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const currentRequestIdRef = useRef<number>(0);

  // Normalize current selected value(s)
  const selectedValues = useMemo<Array<string | number>>(() => {
    if (value === undefined || value === null) return [];
    if (Array.isArray(value)) return value;
    return [value];
  }, [value]);

  // Merge static options into cache map on change
  useEffect(() => {
    if (staticOptions && staticOptions.length > 0) {
      setCachedOptionsMap((prev) => {
        const next = new Map(prev);
        staticOptions.forEach((opt) => next.set(opt.value, opt));
        return next;
      });
    }
  }, [staticOptions]);

  // Backend search fetcher
  const executeSearch = useCallback(
    async (query: string) => {
      const requestId = ++currentRequestIdRef.current;
      setIsLoading(true);

      try {
        let results: SearchSelectionOption<T>[] = [];

        if (onSearch) {
          results = await onSearch(query);
        } else if (searchEndpoint) {
          const params = new URLSearchParams();
          if (query.trim()) {
            params.set(searchParam, query.trim());
          }
          if (extraParams) {
            Object.entries(extraParams).forEach(([k, v]) => {
              if (v !== undefined && v !== null) {
                params.set(k, String(v));
              }
            });
          }

          const qStr = params.toString();
          const url = `${searchEndpoint}${qStr ? `?${qStr}` : ''}`;
          const response = await apiFetch<any>(url);

          const items: T[] = Array.isArray(response)
            ? response
            : response?.items || response?.data || response?.results || [];

          if (mapItem) {
            results = items.map(mapItem);
          } else {
            // Default mapping heuristic
            results = items.map((item: any) => ({
              value: item.id ?? item.code ?? item.value ?? String(item),
              label: item.nameAr ?? item.fullName ?? item.name ?? item.label ?? item.code ?? String(item),
              description: item.description ?? item.specialtyNameAr ?? item.subjectNameAr,
              badge: item.code,
              raw: item,
            }));
          }
        } else if (staticOptions) {
          const q = query.trim().toLowerCase();
          results = staticOptions.filter((opt) => {
            if (!q) return true;
            return (
              opt.label.toLowerCase().includes(q) ||
              (opt.badge && opt.badge.toLowerCase().includes(q)) ||
              (opt.description && opt.description.toLowerCase().includes(q))
            );
          });
        }

        // Only commit if this was the latest request
        if (requestId === currentRequestIdRef.current) {
          setFetchedOptions(results);
          setCachedOptionsMap((prev) => {
            const next = new Map(prev);
            results.forEach((opt) => next.set(opt.value, opt));
            return next;
          });
        }
      } catch (err) {
        if (requestId === currentRequestIdRef.current) {
          setFetchedOptions([]);
        }
      } finally {
        if (requestId === currentRequestIdRef.current) {
          setIsLoading(false);
        }
      }
    },
    [onSearch, searchEndpoint, searchParam, extraParams, mapItem, staticOptions],
  );

  // Debounced search trigger when searchQuery changes
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    // Don't search if not open in dropdown mode, unless preloading
    if (variant === 'dropdown' && !isOpen && !loadInitial) {
      return;
    }

    searchTimeoutRef.current = setTimeout(() => {
      executeSearch(searchQuery);
    }, debounceMs);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery, isOpen, variant, loadInitial, debounceMs, executeSearch]);

  // Initial load on mount if requested
  useEffect(() => {
    if (loadInitial) {
      executeSearch('');
    }
  }, [loadInitial, executeSearch]);

  // Close dropdown on outside click
  useEffect(() => {
    if (variant !== 'dropdown' || !isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, variant]);

  // Available options after category filter
  const displayedOptions = useMemo(() => {
    let list = fetchedOptions.length > 0 ? fetchedOptions : staticOptions || [];

    if (activeCategory !== 'ALL' && categories) {
      const cat = categories.find((c) => c.key === activeCategory);
      if (cat) {
        list = list.filter(cat.filter);
      }
    }

    return list;
  }, [fetchedOptions, staticOptions, activeCategory, categories]);

  // Handle item selection / toggling
  const handleSelect = (option: SearchSelectionOption<T>) => {
    if (disabled || readOnly || option.disabled) return;

    if (mode === 'single') {
      onChange?.(option.value, option);
      setIsOpen(false);
      setSearchQuery('');
    } else {
      const isAlreadySelected = selectedValues.includes(option.value);
      const nextValues = isAlreadySelected
        ? selectedValues.filter((v) => v !== option.value)
        : [...selectedValues, option.value];

      const nextOptions = nextValues.map(
        (val) => cachedOptionsMap.get(val) || { value: val, label: String(val) },
      );

      onChange?.(nextValues, nextOptions);
    }
  };

  const handleRemoveValue = (val: string | number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (disabled || readOnly) return;

    if (mode === 'single') {
      onChange?.(null, undefined);
    } else {
      const nextValues = selectedValues.filter((v) => v !== val);
      const nextOptions = nextValues.map(
        (v) => cachedOptionsMap.get(v) || { value: v, label: String(v) },
      );
      onChange?.(nextValues, nextOptions);
    }
  };

  const handleClearAll = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (disabled || readOnly) return;
    if (mode === 'single') {
      onChange?.(null, undefined);
    } else {
      onChange?.([], []);
    }
  };

  const handleSelectAllFiltered = () => {
    if (disabled || readOnly || mode !== 'multiple') return;
    const newValuesSet = new Set(selectedValues);
    displayedOptions.forEach((opt) => {
      if (!opt.disabled) newValuesSet.add(opt.value);
    });
    const nextValues = Array.from(newValuesSet);
    const nextOptions = nextValues.map(
      (v) => cachedOptionsMap.get(v) || { value: v, label: String(v) },
    );
    onChange?.(nextValues, nextOptions);
  };

  // Keyboard navigation for dropdown
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled || readOnly) return;

    if (e.key === 'Backspace' && searchQuery === '' && mode === 'multiple' && selectedValues.length > 0) {
      const lastVal = selectedValues[selectedValues.length - 1];
      if (lastVal !== undefined) {
        handleRemoveValue(lastVal);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen && variant === 'dropdown') {
        setIsOpen(true);
        setHighlightedIndex(0);
        return;
      }
      setHighlightedIndex((prev) =>
        prev < displayedOptions.length - 1 ? prev + 1 : 0,
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        prev > 0 ? prev - 1 : displayedOptions.length - 1,
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightedIndex >= 0 && displayedOptions[highlightedIndex]) {
        handleSelect(displayedOptions[highlightedIndex]!);
      } else if (displayedOptions.length > 0 && displayedOptions[0]) {
        handleSelect(displayedOptions[0]);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  // Resolve selected options objects for rendering
  const selectedOptionsList = useMemo(() => {
    return selectedValues.map(
      (v) => cachedOptionsMap.get(v) || { value: v, label: String(v) },
    );
  }, [selectedValues, cachedOptionsMap]);

  const visibleOptions = useMemo(() => {
    if (typeof maxVisibleTags === 'number' && maxVisibleTags > 0) {
      return selectedOptionsList.slice(0, maxVisibleTags);
    }
    return selectedOptionsList;
  }, [selectedOptionsList, maxVisibleTags]);

  const hiddenCount = selectedOptionsList.length - visibleOptions.length;
  const hiddenOptions = useMemo(() => {
    return hiddenCount > 0 ? selectedOptionsList.slice(visibleOptions.length) : [];
  }, [selectedOptionsList, visibleOptions.length, hiddenCount]);

  // ==========================================
  // VARIANT: DROPDOWN (Combobox / Select Mode)
  // ==========================================
  if (variant === 'dropdown') {
    const singleSelectedOption =
      mode === 'single' && selectedValues[0] !== undefined
        ? cachedOptionsMap.get(selectedValues[0]) || {
            value: selectedValues[0],
            label: String(selectedValues[0]),
          }
        : null;

    return (
      <div
        ref={containerRef}
        className={cn('relative w-full text-right', isOpen ? 'z-[1000]' : 'z-auto', className)}
        dir="rtl"
      >
        {/* Trigger Button / Input Bar */}
        <div
          role="combobox"
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          aria-controls={`${componentId}-listbox`}
          onClick={() => {
            if (!disabled && !readOnly) {
              setIsOpen((prev) => !prev);
              setTimeout(() => inputRef.current?.focus(), 50);
            }
          }}
          className={cn(
            'flex min-h-10 w-full items-center justify-between gap-2 rounded-xl border border-input bg-card px-3 py-1.5 text-xs shadow-xs transition-colors cursor-pointer select-none',
            'focus-within:ring-2 focus-within:ring-ring focus-within:border-ring',
            disabled && 'opacity-60 cursor-not-allowed bg-muted/40',
            readOnly && 'cursor-default border-dashed bg-muted/20 shadow-none',
          )}
        >
          {/* Selected Value(s) Display */}
          <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
            {mode === 'single' ? (
              singleSelectedOption ? (
                <div className="flex items-center gap-1.5 min-w-0">
                  {singleSelectedOption.icon}
                  <span className="font-semibold text-foreground truncate">
                    {singleSelectedOption.label}
                  </span>
                  {singleSelectedOption.badge && (
                    <span
                      className={cn(
                        'px-1.5 py-0.5 rounded-md font-mono text-[10px] font-medium shrink-0',
                        toneStyles[singleSelectedOption.badgeTone || 'default'],
                      )}
                    >
                      {singleSelectedOption.badge}
                    </span>
                  )}
                </div>
              ) : (
                <span className="text-muted-foreground/75 truncate">{placeholder}</span>
              )
            ) : selectedOptionsList.length > 0 ? (
              <>
                {visibleOptions.map((opt) =>
                  renderTag ? (
                    renderTag(opt, () => handleRemoveValue(opt.value))
                  ) : (
                    <span
                      key={opt.value}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-200/80 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-700 text-xs font-medium shadow-2xs max-w-full"
                    >
                      <span className="truncate max-w-[170px] sm:max-w-[210px] px-0.5">{opt.label}</span>
                      {opt.badge && (
                        <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                          ({opt.badge})
                        </span>
                      )}
                      {!disabled && !readOnly && (
                        <button
                          type="button"
                          aria-label={`إزالة ${opt.label}`}
                          onClick={(e) => handleRemoveValue(opt.value, e)}
                          className="rounded-full p-0.5 text-muted-foreground hover:bg-black/10 dark:hover:bg-white/10 hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring shrink-0"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </span>
                  ),
                )}
                {hiddenCount > 0 && (
                  <div className="relative group/more inline-flex items-center shrink-0">
                    <span
                      className="inline-flex items-center px-2 py-0.5 rounded-lg bg-muted text-muted-foreground text-xs font-semibold border border-border/70 hover:bg-muted/80 transition-colors cursor-help"
                      title={hiddenOptions.map((o) => o.label).join('\n')}
                    >
                      +{hiddenCount} أخرى
                    </span>
                    <div className="absolute bottom-full mb-2 start-0 hidden group-hover/more:block w-72 max-h-56 overflow-y-auto p-3 bg-popover text-popover-foreground border border-border rounded-xl shadow-xl z-50 text-right pointer-events-none animate-in fade-in-50 zoom-in-95">
                      <div className="font-bold text-[11px] text-muted-foreground pb-1.5 mb-1.5 border-b border-border/60">
                        عناصر إضافية محددة ({hiddenCount}):
                      </div>
                      <ul className="space-y-1">
                        {hiddenOptions.map((opt) => (
                          <li key={opt.value} className="truncate text-xs text-foreground">
                            • {opt.label}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <span className="text-muted-foreground/75 truncate">{placeholder}</span>
            )}
          </div>

          {/* Right Controls: Counter, Clear & Chevron */}
          <div className="flex items-center gap-1.5 shrink-0 text-muted-foreground">
            {mode === 'multiple' && selectedValues.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-muted text-muted-foreground tabular-nums">
                {selectedValues.length}
              </span>
            )}
            {clearable && selectedValues.length > 0 && !disabled && !readOnly && (
              <button
                type="button"
                aria-label="مسح الاختيار"
                onClick={handleClearAll}
                className="p-1 rounded-md hover:bg-muted hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            <ChevronDown
              className={cn(
                'h-4 w-4 transition-transform duration-200',
                isOpen && 'rotate-180 text-foreground',
              )}
            />
          </div>
        </div>

        {/* Dropdown Menu */}
        {isOpen && (
          <div
            className={cn(
              'absolute z-[1000] mt-1.5 w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-foreground shadow-2xl overflow-hidden animate-in fade-in-50 zoom-in-95',
            )}
          >
            {/* Search Input in Dropdown Header */}
            <div className="p-2 border-b border-border bg-slate-50 dark:bg-slate-900/60">
              <div className="flex items-center w-full h-8.5 rounded-xl border border-input bg-white dark:bg-slate-900 px-3 shadow-2xs focus-within:ring-2 focus-within:ring-ring transition">
                <Search className="h-4 w-4 text-muted-foreground/70 shrink-0 me-3 pointer-events-none" />
                <input
                  ref={inputRef}
                  type="text"
                  role="searchbox"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  className="flex-1 min-w-0 h-full bg-transparent border-0 p-0 ps-1.5 text-xs text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-0"
                />
                {isLoading ? (
                  <Loader2 className="h-3.5 w-3.5 text-muted-foreground animate-spin shrink-0 ms-1.5" />
                ) : (
                  searchQuery && (
                    <button
                      type="button"
                      aria-label="مسح البحث"
                      onClick={() => setSearchQuery('')}
                      className="h-5 w-5 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground shrink-0 ms-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )
                )}
              </div>

              {/* Optional Category Chips */}
              {categories && categories.length > 0 && (
                <div className="flex flex-wrap items-center gap-1 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveCategory('ALL')}
                    className={cn(
                      'px-2 py-0.5 rounded-md text-[10px] font-semibold transition-colors border focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
                      activeCategory === 'ALL'
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background text-muted-foreground border-input hover:text-foreground',
                    )}
                  >
                    الكل
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() => setActiveCategory(cat.key)}
                      className={cn(
                        'px-2 py-0.5 rounded-md text-[10px] font-semibold transition-colors border focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
                        activeCategory === cat.key
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-background text-muted-foreground border-input hover:text-foreground',
                      )}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Options List */}
            <div
              id={`${componentId}-listbox`}
              ref={listboxRef}
              role="listbox"
              aria-multiselectable={mode === 'multiple'}
              className={cn('p-1.5 overflow-y-auto space-y-1', maxDropdownHeight)}
            >
              {isLoading && displayedOptions.length === 0 ? (
                <div className="py-6 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>{loadingText}</span>
                </div>
              ) : displayedOptions.length === 0 ? (
                <div className="py-6 text-center text-xs text-muted-foreground">
                  {searchQuery ? noResultsText : emptyText}
                </div>
              ) : (
                displayedOptions.map((opt, idx) => {
                  const isSelected = selectedValues.includes(opt.value);
                  const isHighlighted = highlightedIndex === idx;

                  if (renderOption) {
                    return (
                      <div
                        key={opt.value}
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => handleSelect(opt)}
                      >
                        {renderOption(opt, isSelected)}
                      </div>
                    );
                  }

                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      onClick={() => handleSelect(opt)}
                      className={cn(
                        'w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs text-right transition-colors font-medium',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        isSelected && 'bg-primary/10 text-primary font-bold dark:bg-primary/20',
                        isHighlighted && !isSelected && 'bg-muted/80 text-foreground',
                        !isSelected && !isHighlighted && 'hover:bg-muted/60 text-foreground',
                        opt.disabled && 'opacity-50 cursor-not-allowed',
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {mode === 'multiple' && (
                          <div
                            className={cn(
                              'h-4 w-4 rounded-md border flex items-center justify-center shrink-0 transition-colors',
                              isSelected
                                ? 'bg-primary border-primary text-primary-foreground'
                                : 'border-input bg-background',
                            )}
                          >
                            {isSelected && <Check className="h-3 w-3 stroke-[2.5]" />}
                          </div>
                        )}
                        {opt.icon}
                        <div className="min-w-0 text-right">
                          <div className="truncate font-semibold">{opt.label}</div>
                          {opt.description && (
                            <div className="text-[11px] text-muted-foreground truncate font-normal">
                              {opt.description}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {opt.badge && (
                          <span
                            className={cn(
                              'px-1.5 py-0.5 rounded-md font-mono text-[10px] font-medium',
                              toneStyles[opt.badgeTone || 'default'],
                            )}
                          >
                            {opt.badge}
                          </span>
                        )}
                        {mode === 'single' && isSelected && (
                          <Check className="h-3.5 w-3.5 text-primary stroke-[2.5]" />
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Dropdown Footer Actions for Multi-Mode */}
            {mode === 'multiple' && displayedOptions.length > 0 && (
              <div className="p-2 border-t border-border bg-slate-50 dark:bg-slate-800 flex items-center justify-between text-[11px]">
                <button
                  type="button"
                  onClick={handleSelectAllFiltered}
                  className="text-primary font-semibold hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded-sm"
                >
                  تحديد الكل ({displayedOptions.length})
                </button>
                {selectedValues.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="text-destructive font-medium hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded-sm"
                  >
                    مسح التحديد ({selectedValues.length})
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ==========================================
  // VARIANT: PILLS (Inline Search & Cards Mode)
  // ==========================================
  return (
    <div
      className={cn(
        'rounded-2xl border border-border bg-card shadow-xs overflow-hidden transition-colors text-right',
        disabled && 'opacity-60 pointer-events-none',
        className,
      )}
      dir="rtl"
    >
      {/* 1. Header with Search Input & Clear */}
      <div className="p-2.5 border-b border-border/80 bg-muted/20 space-y-2">
        <div className="flex items-center w-full h-9 rounded-xl border border-input bg-background px-3 shadow-2xs focus-within:ring-2 focus-within:ring-ring transition">
          <Search className="h-4 w-4 text-muted-foreground/70 shrink-0 me-3 pointer-events-none" />
          <input
            type="text"
            role="searchbox"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="flex-1 min-w-0 h-full bg-transparent border-0 p-0 ps-1.5 text-xs text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-0"
          />
          {isLoading ? (
            <Loader2 className="h-3.5 w-3.5 text-muted-foreground animate-spin shrink-0 ms-2" />
          ) : (
            searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="مسح البحث"
                className="h-5 w-5 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground shrink-0 ms-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )
          )}
        </div>

        {/* 2. Filter Tabs & Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveCategory('ALL')}
              className={cn(
                'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                activeCategory === 'ALL'
                  ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                  : 'bg-background text-muted-foreground border-input/80 hover:bg-muted/60 hover:text-foreground',
              )}
            >
              <span>الكل</span>
              <span className="opacity-75 text-[10px]">({fetchedOptions.length || staticOptions?.length || 0})</span>
            </button>

            {categories?.map((cat) => (
              <button
                key={cat.key}
                type="button"
                onClick={() => setActiveCategory(cat.key)}
                className={cn(
                  'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  activeCategory === cat.key
                    ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                    : 'bg-background text-muted-foreground border-input/80 hover:bg-muted/60 hover:text-foreground',
                )}
              >
                <span>{cat.label}</span>
              </button>
            ))}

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

          {/* Quick Actions */}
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

      {/* 3. Pills Grid */}
      <div className={cn('p-3 overflow-y-auto space-y-2', maxDropdownHeight)}>
        {isLoading && displayedOptions.length === 0 ? (
          <div className="py-8 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
            <span>{loadingText}</span>
          </div>
        ) : displayedOptions.length === 0 ? (
          <div className="py-6 text-center space-y-2">
            <div className="w-8 h-8 rounded-full bg-muted/60 text-muted-foreground flex items-center justify-center mx-auto">
              <Search className="w-4 h-4" />
            </div>
            <p className="text-xs text-muted-foreground">
              {searchQuery ? (
                <>
                  لا توجد نتائج مطابقة لـ <span className="font-bold text-foreground">«{searchQuery}»</span>
                </>
              ) : (
                emptyText
              )}
            </p>
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-xs text-primary font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
              >
                مسح البحث
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {displayedOptions.map((opt) => {
              const selected = selectedValues.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleSelect(opt)}
                  aria-pressed={selected}
                  disabled={opt.disabled}
                  className={cn(
                    'group inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border transition-colors shadow-xs select-none',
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

      {/* 4. Footer Summary */}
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
