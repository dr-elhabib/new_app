'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Loader2, X, ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Many2OneOption } from '@/lib/select-options';

export type { Many2OneOption };

export interface OdooMany2OneProps {
  value: string | null;
  onChange: (id: string | null) => void;
  search: (q: string) => Promise<Many2OneOption[]>;
  placeholder?: string;
  disabled?: boolean;
  readOnly?: boolean;
  initialLabel?: string;
  className?: string;
  name?: string;
  onOpenRecord?: (id: string) => void;
}

export const OdooMany2One: React.FC<OdooMany2OneProps> = ({
  value,
  onChange,
  search,
  placeholder = 'اختر...',
  disabled = false,
  readOnly = false,
  initialLabel = '',
  className,
  name,
  onOpenRecord,
}) => {
  const [inputText, setInputText] = React.useState(initialLabel);
  const [selectedLabel, setSelectedLabel] = React.useState(initialLabel);
  const [results, setResults] = React.useState<Many2OneOption[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [isOpen, setIsOpen] = React.useState(false);
  const [highlightedIndex, setHighlightedIndex] = React.useState(-1);
  const [dropdownStyle, setDropdownStyle] = React.useState<React.CSSProperties>({});

  const containerRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const dropdownRef = React.useRef<HTMLDivElement>(null);
  const debounceTimerRef = React.useRef<NodeJS.Timeout | null>(null);

  React.useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  React.useEffect(() => {
    if (value === null) {
      setSelectedLabel('');
      setInputText('');
    } else if (initialLabel) {
      setSelectedLabel(initialLabel);
      setInputText(initialLabel);
    }
  }, [value, initialLabel]);

  const updateDropdownPosition = React.useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    setDropdownStyle({
      position: 'fixed',
      top: rect.bottom + 4,
      left: rect.left,
      width: rect.width,
      zIndex: 9999,
    });
  }, []);

  React.useEffect(() => {
    if (!isOpen) return;
    updateDropdownPosition();
    const onScrollOrResize = () => updateDropdownPosition();
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [isOpen, updateDropdownPosition]);

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current && !containerRef.current.contains(target) &&
        dropdownRef.current && !dropdownRef.current.contains(target)
      ) {
        setIsOpen(false);
        setHighlightedIndex(-1);
        setInputText(selectedLabel);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [selectedLabel]);

  const triggerSearch = (query: string) => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    setIsLoading(true);
    debounceTimerRef.current = setTimeout(async () => {
      try {
        const data = await search(query);
        setResults(data);
        setHighlightedIndex(-1);
        setIsOpen(true);
      } catch (err) {
        console.error('OdooMany2One search failed:', err);
        setResults([]);
      } finally {
        setIsLoading(false);
      }
    }, 200);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value;
    setInputText(query);
    triggerSearch(query);
  };

  const handleSelect = (option: Many2OneOption) => {
    setSelectedLabel(option.label);
    setInputText(option.label);
    onChange(option.id);
    setIsOpen(false);
  };

  const handleClear = () => {
    if (disabled || readOnly) return;
    setSelectedLabel('');
    setInputText('');
    setResults([]);
    onChange(null);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled || readOnly) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        triggerSearch(inputText);
      } else if (results.length > 0) {
        setHighlightedIndex((prev) => (prev < results.length - 1 ? prev + 1 : 0));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (isOpen && results.length > 0) {
        setHighlightedIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (isOpen && results.length > 0 && highlightedIndex >= 0 && results[highlightedIndex]) {
        handleSelect(results[highlightedIndex]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      setInputText(selectedLabel);
    }
  };

  const dropdown = isOpen && !readOnly && !disabled ? createPortal(
    <div
      ref={dropdownRef}
      role="listbox"
      style={dropdownStyle}
      className="max-h-56 overflow-auto rounded-md border border-border bg-card p-1 text-foreground shadow-lg"
    >
      {results.length === 0 && !isLoading ? (
        <div className="py-2 px-3 text-xs text-muted-foreground text-center">
          لا توجد نتائج مطابقة
        </div>
      ) : (
        results.map((opt, idx) => {
          const isHighlighted = idx === highlightedIndex;
          const isSelected = opt.id === value;

          return (
            <div
              key={opt.id}
              role="option"
              aria-selected={isSelected}
              onMouseEnter={() => setHighlightedIndex(idx)}
              onClick={() => handleSelect(opt)}
              className={cn(
                'flex items-center justify-between gap-2 rounded px-2.5 py-1.5 text-sm cursor-pointer transition-colors select-none',
                isHighlighted ? 'bg-accent text-accent-foreground' : 'hover:bg-muted/50',
                isSelected && 'font-semibold text-primary',
              )}
            >
              <span className="truncate">{opt.label}</span>
              {isSelected && <span className="text-xs text-primary font-bold">✓</span>}
            </div>
          );
        })
      )}
    </div>,
    document.body,
  ) : null;

  return (
    <div ref={containerRef} className={cn('relative w-full', className)}>
      <div
        className={cn(
          'flex h-9 w-full items-center gap-1.5 rounded-md border border-input bg-card px-2.5 text-sm transition-colors',
          'focus-within:ring-2 focus-within:ring-ring focus-within:border-transparent',
          disabled && 'cursor-not-allowed opacity-60 bg-muted/30',
          readOnly && 'border-transparent bg-transparent px-0 shadow-none cursor-default',
        )}
      >
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          name={name}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          disabled={disabled}
          readOnly={readOnly}
          value={inputText}
          placeholder={placeholder}
          onChange={handleInputChange}
          onFocus={() => {
            if (!readOnly && !disabled) {
              triggerSearch(inputText);
            }
          }}
          onKeyDown={handleKeyDown}
          className={cn(
            'min-w-0 flex-1 bg-transparent py-1 outline-none focus-visible:ring-0 placeholder:text-muted-foreground disabled:cursor-not-allowed',
            readOnly && 'cursor-default font-medium',
          )}
        />

        {isLoading ? (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
        ) : null}

        {!readOnly && !disabled && (value !== null || inputText.length > 0) ? (
          <button
            type="button"
            aria-label="مسح"
            onClick={handleClear}
            className="flex shrink-0 rounded p-0.5 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}

        {onOpenRecord && value && (
          <button
            type="button"
            aria-label="فتح السجل"
            onClick={() => onOpenRecord(value)}
            className="flex shrink-0 rounded p-0.5 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </button>
        )}

        {!readOnly && (
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            onClick={() => {
              if (!disabled) {
                if (isOpen) {
                  setIsOpen(false);
                } else {
                  inputRef.current?.focus();
                  triggerSearch(inputText);
                }
              }
            }}
            className="flex shrink-0 text-muted-foreground transition-transform"
          >
            <ChevronDown className={cn('h-4 w-4 transition-transform', isOpen && 'rotate-180')} />
          </button>
        )}
      </div>

      {dropdown}
    </div>
  );
};
