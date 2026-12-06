'use client';

import { useCallback, useLayoutEffect, useState } from 'react';
import type * as React from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  TONE_STYLES,
  type SearchSelectionCategory,
  type SearchSelectionMode,
  type SearchSelectionOption,
} from './search-selection.types';
import { CategoryChips, EmptyOptions, SearchBox } from './SearchSelectionShared';
import type { useSearchSelection } from './use-search-selection';

export interface SearchSelectionDropdownProps<T> {
  state: ReturnType<typeof useSearchSelection<T>>;
  mode: SearchSelectionMode;
  placeholder: string;
  searchPlaceholder: string;
  noResultsText: string;
  loadingText: string;
  emptyText: string;
  disabled: boolean;
  readOnly: boolean;
  clearable: boolean;
  maxDropdownHeight: string;
  dropdownPlacement?: 'auto' | 'top' | 'bottom';
  hideTags?: boolean;
  className?: string;
  categories?: Array<SearchSelectionCategory<T>>;
  renderOption?: (option: SearchSelectionOption<T>, isSelected: boolean) => React.ReactNode;
  renderTag?: (option: SearchSelectionOption<T>, onRemove: () => void) => React.ReactNode;
}

/** Dropdown / Combobox variant of SearchSelection. */
export function SearchSelectionDropdown<T>({
  state,
  mode,
  placeholder,
  searchPlaceholder,
  noResultsText,
  loadingText,
  emptyText,
  disabled,
  readOnly,
  clearable,
  maxDropdownHeight,
  dropdownPlacement = 'auto',
  hideTags = false,
  className,
  categories,
  renderOption,
  renderTag,
}: SearchSelectionDropdownProps<T>) {
  const {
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
    highlightedOptionId,
    containerRef,
    triggerRef,
    dropdownRef,
    inputRef,
    listboxRef,
    selectedValues,
    selectedSet,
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
  } = state;

  const singleSelectedOption =
    mode === 'single' && selectedValues[0] !== undefined
      ? resolveOption(selectedValues[0])
      : null;

  const [portalLayout, setPortalLayout] = useState<{
    host: Element;
    style: React.CSSProperties;
  } | null>(null);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === 'undefined') return;

    const dialogHost = trigger.closest('[role="dialog"]');
    const host = dialogHost ?? document.body;
    const rect = trigger.getBoundingClientRect();
    const hostBounds = dialogHost?.getBoundingClientRect();

    // Measure available space against the dialog (when inside one) or viewport.
    const spaceBelow = hostBounds
      ? hostBounds.bottom - rect.bottom
      : window.innerHeight - rect.bottom;
    const spaceAbove = hostBounds ? rect.top - hostBounds.top : rect.top;
    const openUpward =
      dropdownPlacement === 'top'
        ? true
        : dropdownPlacement === 'bottom'
          ? false
          : spaceBelow < 220 && spaceAbove > spaceBelow;
    const gap = 6;
    const availableSpace = Math.max(160, (openUpward ? spaceAbove : spaceBelow) - gap - 8);

    if (dialogHost && hostBounds) {
      setPortalLayout({
        host,
        style: {
          position: 'absolute',
          left: rect.left - hostBounds.left,
          width: rect.width,
          maxHeight: availableSpace,
          top: openUpward ? undefined : rect.bottom - hostBounds.top + gap,
          bottom: openUpward ? hostBounds.bottom - rect.top + gap : undefined,
        },
      });
    } else {
      setPortalLayout({
        host,
        style: {
          position: 'fixed',
          left: rect.left,
          width: rect.width,
          maxHeight: availableSpace,
          top: openUpward ? undefined : rect.bottom + gap,
          bottom: openUpward ? window.innerHeight - rect.top + gap : undefined,
        },
      });
    }
  }, [triggerRef, dropdownPlacement]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePosition();
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [isOpen, updatePosition]);

  return (
    <div
      ref={containerRef}
      className={cn('relative w-full text-start', isOpen ? 'z-[1000]' : 'z-auto', className)}
      dir="rtl"
    >
      {/* Trigger Button / Input Bar */}
      <div
        ref={triggerRef}
        role="combobox"
        tabIndex={disabled || readOnly ? -1 : 0}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-controls={`${componentId}-listbox`}
        aria-activedescendant={highlightedOptionId}
        onClick={() => {
          if (!disabled && !readOnly) {
            setIsOpen((prev) => !prev);
            setTimeout(() => inputRef.current?.focus(), 50);
          }
        }}
        onKeyDown={(e) => {
          if (disabled || readOnly) return;
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
            e.preventDefault();
            setIsOpen(true);
            setHighlightedIndex(0);
            setTimeout(() => inputRef.current?.focus(), 50);
          }
        }}
        className={cn(
          'flex min-h-10 w-full items-center justify-between gap-2 rounded-xl border border-input bg-card px-3 py-1.5 text-xs shadow-xs transition-colors cursor-pointer select-none',
          !disabled && !readOnly && 'hover:border-slate-300 dark:hover:border-slate-700',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20',
          isOpen && 'border-primary/60 ring-2 ring-primary/15',
          disabled && 'opacity-60 cursor-not-allowed bg-muted/40',
          readOnly && 'cursor-default border-dashed bg-muted/20 shadow-none',
        )}
      >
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
                      TONE_STYLES[singleSelectedOption.badgeTone || 'default'],
                    )}
                  >
                    {singleSelectedOption.badge}
                  </span>
                )}
              </div>
            ) : (
              <span className="text-muted-foreground/75 truncate">{placeholder}</span>
            )
          ) : !hideTags && selectedOptionsList.length > 0 ? (
            <>
              {visibleOptions.map((opt) =>
                renderTag ? (
                  renderTag(opt, () => handleRemoveValue(opt.value))
                ) : (
                  <span
                    key={opt.value}
                    title={opt.description ? `${opt.label}\n${opt.description}` : undefined}
                    className="relative group/tag inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-200/80 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-700 text-xs font-medium shadow-2xs max-w-full"
                  >
                    <span className="truncate max-w-[170px] sm:max-w-[210px] px-0.5">
                      {opt.label}
                    </span>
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
                    {opt.description && (
                      <div className="absolute bottom-full mb-2 start-0 hidden group-hover/tag:block w-72 p-2.5 bg-popover text-popover-foreground border border-border rounded-xl shadow-xl z-50 text-start pointer-events-none">
                        <div className="font-semibold text-[11px] text-foreground mb-1">
                          {opt.label}
                        </div>
                        <p className="text-[11px] text-muted-foreground leading-relaxed whitespace-normal">
                          {opt.description}
                        </p>
                      </div>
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
                  <div className="absolute bottom-full mb-2 start-0 hidden group-hover/more:block w-72 max-h-56 overflow-y-auto p-3 bg-popover text-popover-foreground border border-border rounded-xl shadow-xl z-50 text-start pointer-events-none animate-in fade-in-50 zoom-in-95">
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

      {/* Dropdown Menu (portaled to dialog or body to avoid overflow clipping) */}
      {isOpen &&
        portalLayout &&
        createPortal(
          <div
            ref={dropdownRef}
            dir="rtl"
            style={portalLayout.style}
            className="z-[1000] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-foreground shadow-2xl overflow-hidden animate-in fade-in-50 zoom-in-95"
          >
          <div className="p-2 border-b border-border bg-slate-50 dark:bg-slate-900/60 shrink-0">
            <SearchBox
              inputRef={inputRef}
              value={searchQuery}
              onChange={setSearchQuery}
              onKeyDown={handleKeyDown}
              placeholder={searchPlaceholder}
              isLoading={isLoading}
              ariaActiveDescendant={highlightedOptionId}
            />

            {categories && categories.length > 0 && (
              <div className="flex flex-wrap items-center gap-1 pt-2">
                <CategoryChips
                  categories={categories}
                  activeCategory={activeCategory}
                  onSelectCategory={setActiveCategory}
                  compact
                />
              </div>
            )}
          </div>

          <div
            id={`${componentId}-listbox`}
            ref={listboxRef}
            role="listbox"
            aria-multiselectable={mode === 'multiple'}
            className={cn('p-1.5 overflow-y-auto space-y-1 min-h-0 flex-1', maxDropdownHeight)}
          >
            {isLoading && displayedOptions.length === 0 ? (
              <div className="p-2 space-y-1.5" aria-busy="true">
                <span className="sr-only">{loadingText}</span>
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    aria-hidden="true"
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl"
                  >
                    <div className="h-3.5 w-40 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
                    <div className="h-3.5 w-12 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
                  </div>
                ))}
              </div>
            ) : displayedOptions.length === 0 ? (
              <EmptyOptions
                searchQuery={searchQuery}
                noResultsText={noResultsText}
                emptyText={emptyText}
                onClearSearch={() => {
                  setSearchQuery('');
                  inputRef.current?.focus();
                }}
              />
            ) : (
              displayedOptions.map((opt, idx) => {
                const isSelected = selectedSet.has(opt.value);
                const isHighlighted = highlightedIndex === idx;
                const optId = `${componentId}-opt-${idx}`;

                if (renderOption) {
                  return (
                    <div
                      key={opt.value}
                      id={optId}
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => handleSelect(opt)}
                    >
                      {renderOption(opt, isSelected)}
                    </div>
                  );
                }

                return (
                  <button
                    key={opt.value}
                    id={optId}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => handleSelect(opt)}
                    className={cn(
                      'w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs text-start transition-colors font-medium',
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
                      <div className="min-w-0 text-start">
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
                            TONE_STYLES[opt.badgeTone || 'default'],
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

          {mode === 'multiple' && displayedOptions.length > 0 && (
            <div className="p-2 border-t border-border bg-slate-50 dark:bg-slate-800 flex items-center justify-between text-[11px] shrink-0">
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
        </div>,
        portalLayout.host,
      )}
    </div>
  );
}
