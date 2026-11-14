'use client';

import * as React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ODOO_COLORS } from './OdooColorPicker';

export interface TagItem {
  id: string;
  label: string;
  color?: number;
}

export interface OdooMany2ManyTagsProps {
  tags: TagItem[];
  onChange?: (tags: TagItem[]) => void;
  availableTags?: TagItem[];
  readOnly?: boolean;
  disabled?: boolean;
  placeholder?: string;
  allowCreate?: boolean;
  className?: string;
}

export const OdooMany2ManyTags: React.FC<OdooMany2ManyTagsProps> = ({
  tags,
  onChange,
  availableTags = [],
  readOnly = false,
  disabled = false,
  placeholder = 'أضف وسماً...',
  allowCreate = true,
  className,
}) => {
  const [inputValue, setInputValue] = React.useState('');
  const [isOpen, setIsOpen] = React.useState(false);
  const [highlightedIndex, setHighlightedIndex] = React.useState(-1);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  // Filter available tags that are not yet selected
  const filteredAvailableTags = React.useMemo(() => {
    const selectedIds = new Set(tags.map((t) => t.id));
    const query = inputValue.trim().toLowerCase();
    return availableTags.filter((t) => {
      if (selectedIds.has(t.id)) return false;
      if (!query) return true;
      return t.label.toLowerCase().includes(query);
    });
  }, [tags, availableTags, inputValue]);

  // Close dropdown on outside click
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleRemoveTag = (tagId: string) => {
    if (disabled || readOnly) return;
    onChange?.(tags.filter((t) => t.id !== tagId));
  };

  const handleAddTag = (tag: TagItem) => {
    if (disabled || readOnly) return;
    onChange?.([...tags, tag]);
    setInputValue('');
    setIsOpen(false);
    setHighlightedIndex(-1);
    inputRef.current?.focus();
  };

  const handleCreateTag = (label: string) => {
    const trimmed = label.trim();
    if (!trimmed || disabled || readOnly) return;

    // Check if tag already exists in current tags
    const alreadySelected = tags.some((t) => t.label.toLowerCase() === trimmed.toLowerCase());
    if (alreadySelected) {
      setInputValue('');
      setIsOpen(false);
      return;
    }

    // Check if matches an available tag
    const matchingAvailable = availableTags.find(
      (t) => t.label.toLowerCase() === trimmed.toLowerCase(),
    );
    if (matchingAvailable) {
      handleAddTag(matchingAvailable);
      return;
    }

    if (allowCreate) {
      const newTag: TagItem = {
        id: `tag-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: trimmed,
        color: (tags.length % 10) + 1, // assign a nice non-zero color
      };
      handleAddTag(newTag);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled || readOnly) return;

    if (e.key === 'Backspace' && inputValue === '' && tags.length > 0) {
      // Remove last tag
      e.preventDefault();
      const lastTag = tags[tags.length - 1];
      if (lastTag) {
        handleRemoveTag(lastTag.id);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      if (!isOpen && filteredAvailableTags.length > 0) {
        setIsOpen(true);
        setHighlightedIndex(0);
        return;
      }
      if (filteredAvailableTags.length > 0) {
        e.preventDefault();
        setHighlightedIndex((prev) => (prev + 1) % filteredAvailableTags.length);
      }
    } else if (e.key === 'ArrowUp') {
      if (filteredAvailableTags.length > 0) {
        e.preventDefault();
        setHighlightedIndex((prev) =>
          prev <= 0 ? filteredAvailableTags.length - 1 : prev - 1,
        );
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (isOpen && highlightedIndex >= 0 && filteredAvailableTags[highlightedIndex]) {
        handleAddTag(filteredAvailableTags[highlightedIndex]);
      } else if (inputValue.trim()) {
        handleCreateTag(inputValue);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div ref={containerRef} className={cn('relative w-full', className)}>
      <div
        onClick={() => {
          if (!disabled && !readOnly) {
            inputRef.current?.focus();
          }
        }}
        className={cn(
          'flex min-h-9 w-full flex-wrap items-center gap-1.5 rounded-md border border-input bg-card px-2.5 py-1 text-sm transition-colors',
          'focus-within:ring-2 focus-within:ring-ring focus-within:border-transparent',
          disabled && 'cursor-not-allowed opacity-60 bg-muted/30',
          readOnly && 'border-transparent bg-transparent px-0 py-0 shadow-none cursor-default',
        )}
      >
        {tags.map((tag) => {
          const colorDef =
            tag.color !== undefined && tag.color >= 0 && tag.color < ODOO_COLORS.length
              ? ODOO_COLORS[tag.color]
              : null;

          const hasColor = colorDef && colorDef.index > 0;

          return (
            <span
              key={tag.id}
              style={
                hasColor
                  ? {
                      backgroundColor: colorDef.hex,
                      color: colorDef.checkClass.includes('white') ? '#ffffff' : '#18181b',
                    }
                  : undefined
              }
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors select-none',
                !hasColor && 'bg-muted text-muted-foreground border border-border/70',
              )}
            >
              <span>{tag.label}</span>
              {!readOnly && !disabled ? (
                <button
                  type="button"
                  aria-label={`حذف ${tag.label}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemoveTag(tag.id);
                  }}
                  className={cn(
                    'rounded-full p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
                    hasColor ? 'hover:bg-black/20 text-current' : 'hover:bg-muted-foreground/20 text-muted-foreground hover:text-foreground',
                  )}
                >
                  <X className="h-3 w-3" />
                </button>
              ) : null}
            </span>
          );
        })}

        {!readOnly && (
          <input
            ref={inputRef}
            type="text"
            disabled={disabled}
            value={inputValue}
            placeholder={tags.length === 0 ? placeholder : ''}
            aria-label={placeholder || 'إضافة وسم'}
            onChange={(e) => {
              setInputValue(e.target.value);
              setIsOpen(true);
              setHighlightedIndex(0);
            }}
            onFocus={() => {
              if (filteredAvailableTags.length > 0 || inputValue.trim()) {
                setIsOpen(true);
              }
            }}
            onKeyDown={handleKeyDown}
            className={cn(
              'min-w-[80px] flex-1 bg-transparent py-0.5 text-sm outline-none focus-visible:ring-0 placeholder:text-muted-foreground disabled:cursor-not-allowed',
            )}
          />
        )}
      </div>

      {/* Available tags dropdown popover */}
      {isOpen && !readOnly && !disabled && (filteredAvailableTags.length > 0 || (allowCreate && inputValue.trim().length > 0)) && (
        <div
          role="listbox"
          className="absolute z-50 mt-1 max-h-56 w-full overflow-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md transition-opacity"
        >
          {filteredAvailableTags.map((tag, idx) => {
            const isHighlighted = idx === highlightedIndex;
            const colorDef =
              tag.color !== undefined && tag.color >= 0 && tag.color < ODOO_COLORS.length
                ? ODOO_COLORS[tag.color]
                : null;

            return (
              <div
                key={tag.id}
                role="option"
                aria-selected={isHighlighted}
                onMouseEnter={() => setHighlightedIndex(idx)}
                onClick={() => handleAddTag(tag)}
                className={cn(
                  'flex items-center justify-between gap-2 rounded px-2 py-1.5 text-xs font-medium cursor-pointer transition-colors select-none',
                  isHighlighted ? 'bg-accent text-accent-foreground' : 'hover:bg-muted/50',
                )}
              >
                <span>{tag.label}</span>
                {colorDef && colorDef.index > 0 ? (
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: colorDef.hex }}
                  />
                ) : null}
              </div>
            );
          })}

          {allowCreate &&
            inputValue.trim() &&
            !filteredAvailableTags.some(
              (t) => t.label.toLowerCase() === inputValue.trim().toLowerCase(),
            ) && (
              <div
                role="option"
                aria-selected={highlightedIndex === filteredAvailableTags.length}
                onClick={() => handleCreateTag(inputValue)}
                className={cn(
                  'flex items-center gap-2 rounded px-2 py-1.5 text-xs font-medium cursor-pointer transition-colors border-t border-border/40 text-primary',
                  highlightedIndex === filteredAvailableTags.length ? 'bg-accent' : 'hover:bg-muted/50',
                )}
              >
                <span>إنشاء &quot;{inputValue.trim()}&quot;</span>
              </div>
            )}
        </div>
      )}
    </div>
  );
};
