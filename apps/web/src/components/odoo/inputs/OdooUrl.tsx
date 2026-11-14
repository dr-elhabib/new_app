'use client';

import * as React from 'react';
import { ExternalLink, Globe } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface OdooUrlProps {
  value: string;
  onChange?: (val: string) => void;
  readOnly?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  'aria-label'?: string;
}

export const OdooUrl = React.forwardRef<HTMLInputElement, OdooUrlProps>(
  (
    {
      value,
      onChange,
      readOnly = false,
      disabled = false,
      placeholder = 'https://example.dz',
      className,
      'aria-label': ariaLabel = 'رابط الموقع',
    },
    ref
  ) => {
    return (
      <div
        className={cn(
          'relative flex items-center w-full rounded-md border border-input bg-background',
          'transition-colors',
          'focus-within:ring-2 focus-within:ring-ring focus-within:border-ring',
          disabled && 'opacity-50 cursor-not-allowed',
          readOnly && 'bg-muted/40 border-dashed',
          className
        )}
      >
        <span className="ps-2.5 text-muted-foreground pointer-events-none" aria-hidden="true">
          <Globe className="h-4 w-4" />
        </span>
        <input
          ref={ref}
          type="url"
          dir="ltr"
          value={value}
          placeholder={placeholder}
          aria-label={ariaLabel}
          readOnly={readOnly}
          disabled={disabled}
          onChange={(e) => onChange?.(e.target.value)}
          className={cn(
            'flex-1 bg-transparent px-2.5 py-1.5 text-sm font-sans text-start',
            'focus:outline-none focus:ring-0 disabled:cursor-not-allowed'
          )}
        />
        {value && !disabled && (
          <a
            href={value}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="فتح الرابط"
            className={cn(
              'me-1.5 p-1 rounded-sm text-muted-foreground hover:text-primary hover:bg-muted',
              'transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
            )}
          >
            <ExternalLink className="h-4 w-4" />
          </a>
        )}
      </div>
    );
  }
);

OdooUrl.displayName = 'OdooUrl';
