'use client';

import { X } from 'lucide-react';
import * as React from 'react';
import { cn } from '@/lib/utils';

export interface OdooTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  variant?: 'standard' | 'inline';
  onClear?: () => void;
}

export const OdooTextarea = React.forwardRef<HTMLTextAreaElement, OdooTextareaProps>(
  ({ className, variant = 'standard', onClear, value, style, ...props }, ref) => {
    const innerRef = React.useRef<HTMLTextAreaElement | null>(null);
    const setRefs = React.useCallback(
      (node: HTMLTextAreaElement | null) => {
        innerRef.current = node;
        if (typeof ref === 'function') ref(node);
        else if (ref) ref.current = node;
      },
      [ref],
    );

    const resize = React.useCallback(() => {
      const el = innerRef.current;
      if (!el) return;
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    }, []);

    // biome-ignore lint/correctness/useExhaustiveDependencies: resize whenever value changes
    React.useEffect(() => {
      resize();
    }, [value, resize]);

    const hasValue = value !== undefined && value !== null && String(value).length > 0;
    const showClear = Boolean(onClear) && hasValue && !props.disabled && !props.readOnly;

    return (
      <div
        className={cn(
          'relative flex w-full text-sm transition-colors focus-within:ring-2 focus-within:ring-ring',
          variant === 'standard'
            ? 'rounded-md border border-input bg-card px-3 shadow-sm'
            : 'rounded-none border-b border-transparent bg-transparent px-1 hover:border-input focus-within:border-primary',
          props.disabled && 'cursor-not-allowed opacity-50',
        )}
      >
        <textarea
          ref={setRefs}
          value={value}
          rows={props.rows ?? 2}
          style={{ overflow: 'hidden', resize: 'none', ...style }}
          className={cn(
            'min-h-9 min-w-0 flex-1 bg-transparent py-2 outline-none focus-visible:ring-0 placeholder:text-muted-foreground disabled:cursor-not-allowed',
            className,
          )}
          {...props}
          onInput={(e) => {
            resize();
            props.onInput?.(e);
          }}
        />
        {showClear ? (
          <button
            type="button"
            aria-label="مسح"
            onClick={onClear}
            className="ms-2 mt-2 flex h-4 shrink-0 rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>
    );
  },
);
OdooTextarea.displayName = 'OdooTextarea';
