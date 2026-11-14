'use client';

import * as React from 'react';
import { Copy, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface OdooCopyButtonProps {
  text: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
  variant?: 'icon' | 'button' | 'pill';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
}

const sizeClasses = {
  sm: {
    btn: 'h-7 px-2 text-xs gap-1',
    iconOnly: 'h-7 w-7 p-1',
    icon: 'h-3.5 w-3.5',
  },
  md: {
    btn: 'h-8 px-2.5 text-xs gap-1.5',
    iconOnly: 'h-8 w-8 p-1.5',
    icon: 'h-4 w-4',
  },
  lg: {
    btn: 'h-9 px-3 text-sm gap-2',
    iconOnly: 'h-9 w-9 p-2',
    icon: 'h-4.5 w-4.5',
  },
};

export const OdooCopyButton = React.forwardRef<HTMLButtonElement, OdooCopyButtonProps>(
  (
    {
      text,
      label,
      copiedLabel = 'تم النسخ!',
      className,
      variant,
      size = 'md',
      disabled = false,
    },
    ref,
  ) => {
    const [copied, setCopied] = React.useState(false);
    const timeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

    React.useEffect(() => {
      return () => {
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
        }
      };
    }, []);

    const resolvedVariant = variant || (label ? 'button' : 'icon');
    const sizes = sizeClasses[size];

    const handleCopy = async (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      if (disabled) return;

      try {
        if (navigator?.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
        } else {
          // Fallback for older browsers or non-secure contexts
          const textArea = document.createElement('textarea');
          textArea.value = text;
          textArea.style.position = 'fixed';
          textArea.style.opacity = '0';
          document.body.appendChild(textArea);
          textArea.focus();
          textArea.select();
          document.execCommand('copy');
          document.body.removeChild(textArea);
        }

        setCopied(true);
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
        }
        timeoutRef.current = setTimeout(() => {
          setCopied(false);
        }, 2000);
      } catch (err) {
        console.error('Failed to copy to clipboard', err);
      }
    };

    const currentAriaLabel = copied ? copiedLabel : (label || 'نسخ إلى الحافظة');

    return (
      <button
        ref={ref}
        type="button"
        disabled={disabled}
        onClick={handleCopy}
        aria-label={currentAriaLabel}
        title={currentAriaLabel}
        className={cn(
          'inline-flex items-center justify-center font-medium transition-colors transition-transform duration-150',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
          'disabled:pointer-events-none disabled:opacity-50',
          resolvedVariant === 'icon' && [
            'rounded-md text-muted-foreground hover:bg-muted hover:text-foreground active:scale-95',
            sizes.iconOnly,
          ],
          resolvedVariant === 'button' && [
            'rounded-md border border-input bg-card text-foreground shadow-2xs hover:bg-muted/80 active:scale-95',
            sizes.btn,
          ],
          resolvedVariant === 'pill' && [
            'rounded-full border border-border bg-muted/60 text-muted-foreground hover:border-primary/40 hover:text-foreground active:scale-95',
            sizes.btn,
          ],
          copied && 'border-emerald-500/50 text-emerald-600 dark:text-emerald-400',
          className,
        )}
      >
        {copied ? (
          <Check className={cn(sizes.icon, 'text-emerald-600 dark:text-emerald-400 shrink-0')} aria-hidden="true" />
        ) : (
          <Copy className={cn(sizes.icon, 'shrink-0')} aria-hidden="true" />
        )}

        {label ? (
          <span className="truncate">{copied ? copiedLabel : label}</span>
        ) : null}
      </button>
    );
  },
);

OdooCopyButton.displayName = 'OdooCopyButton';
