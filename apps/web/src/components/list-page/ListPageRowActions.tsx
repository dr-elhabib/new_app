'use client';

import type * as React from 'react';
import Link from 'next/link';
import { MoreHorizontal } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

export interface RowActionMenuItem {
  label: string;
  href?: string;
  target?: React.HTMLAttributeAnchorTarget;
  rel?: string;
  onClick?: () => void;
  icon?: React.ReactNode;
  variant?: 'default' | 'danger';
  disabled?: boolean;
}

export interface ListPageRowActionsProps {
  primary?: {
    label: string;
    href?: string;
    target?: React.HTMLAttributeAnchorTarget;
    rel?: string;
    onClick?: () => void;
    icon?: React.ReactNode;
    tone?: 'default' | 'dark' | 'primary';
  };
  menuItems?: RowActionMenuItem[];
  className?: string;
}

const PRIMARY_TONE_CLASS: Record<'default' | 'dark' | 'primary', string> = {
  default:
    'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 shadow-2xs',
  dark:
    'bg-[#1E293B] text-white hover:bg-[#0F172A] shadow-xs',
  primary:
    'bg-[#2563EB] text-white hover:bg-[#1D4ED8] shadow-xs',
};

/** Unified table row actions: a clean primary pill button plus an optional `...` dropdown menu. */
export function ListPageRowActions({
  primary,
  menuItems,
  className,
}: ListPageRowActionsProps) {
  const hasMenu = Boolean(menuItems && menuItems.length > 0);
  const primaryClass = cn(
    'inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400',
    PRIMARY_TONE_CLASS[primary?.tone ?? 'default'],
  );

  return (
    <div
      className={cn('inline-flex items-center gap-1.5', className)}
      onClick={(e) => e.stopPropagation()}
    >
      {primary &&
        (primary.href ? (
          <Link
            href={primary.href}
            target={primary.target}
            rel={primary.rel ?? (primary.target === '_blank' ? 'noopener noreferrer' : undefined)}
            className={primaryClass}
          >
            {primary.icon}
            <span>{primary.label}</span>
          </Link>
        ) : (
          <button type="button" onClick={primary.onClick} className={primaryClass}>
            {primary.icon}
            <span>{primary.label}</span>
          </button>
        ))}

      {hasMenu && (
        <DropdownMenu dir="rtl">
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="خيارات إضافية"
              title="خيارات إضافية"
              className="size-7 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-50 shadow-2xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
            >
              <MoreHorizontal aria-hidden="true" className="size-3.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-44 rounded-xl border border-slate-200 bg-white p-1 shadow-lg text-start z-50"
          >
            {menuItems!.map((item, idx) =>
              item.href ? (
                <DropdownMenuItem key={`${item.label}-${idx}`} asChild disabled={item.disabled}>
                  <Link
                    href={item.href}
                    target={item.target}
                    rel={item.rel ?? (item.target === '_blank' ? 'noopener noreferrer' : undefined)}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </Link>
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  key={`${item.label}-${idx}`}
                  disabled={item.disabled}
                  onClick={item.onClick}
                  className={cn(
                    'w-full flex items-center gap-2 text-start rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                    item.variant === 'danger'
                      ? 'text-red-600 hover:bg-red-50 hover:text-red-700 focus:text-red-700'
                      : 'text-slate-700 hover:bg-slate-50',
                  )}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </DropdownMenuItem>
              ),
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
