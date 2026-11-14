'use client';

import * as React from 'react';
import { Mail, Send } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface OdooEmailProps {
  value: string;
  onChange?: (val: string) => void;
  onSendEmail?: () => void;
  readOnly?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  'aria-label'?: string;
}

export const OdooEmail = React.forwardRef<HTMLInputElement, OdooEmailProps>(
  (
    {
      value,
      onChange,
      onSendEmail,
      readOnly = false,
      disabled = false,
      placeholder = 'name@example.dz',
      className,
      'aria-label': ariaLabel = 'البريد الإلكتروني',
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
          <Mail className="h-4 w-4" />
        </span>
        <input
          ref={ref}
          type="email"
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
          onSendEmail ? (
            <button
              type="button"
              onClick={onSendEmail}
              aria-label="إرسال بريد إلكتروني"
              className={cn(
                'me-1.5 p-1 rounded-sm text-muted-foreground hover:text-primary hover:bg-muted',
                'transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
              )}
            >
              <Send className="h-4 w-4" />
            </button>
          ) : (
            <a
              href={`mailto:${value}`}
              aria-label="إرسال بريد إلكتروني"
              className={cn(
                'me-1.5 p-1 rounded-sm text-muted-foreground hover:text-primary hover:bg-muted',
                'transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
              )}
            >
              <Send className="h-4 w-4" />
            </a>
          )
        )}
      </div>
    );
  }
);

OdooEmail.displayName = 'OdooEmail';
