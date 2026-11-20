'use client';

import { ChevronLeft, Filter, Layers, Search, X } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { type OdooViewType, ViewSwitcher } from './ViewSwitcher';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface FilterItem {
  id: string;
  label: string;
}

export interface OptionItem {
  id: string;
  label: string;
  active?: boolean;
}

export interface ControlPanelProps {
  breadcrumbs?: BreadcrumbItem[];
  title?: string;
  subtitle?: string;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  searchPlaceholder?: string;
  activeFilters?: FilterItem[];
  onFilterRemove?: (id: string) => void;
  filterOptions?: OptionItem[];
  onFilterToggle?: (id: string) => void;
  groupByOptions?: OptionItem[];
  onGroupByToggle?: (id: string) => void;
  currentView?: OdooViewType;
  onViewChange?: (view: OdooViewType) => void;
  availableViews?: OdooViewType[];
  primaryAction?: {
    label: string;
    onClick?: () => void;
    href?: string;
    disabled?: boolean;
    icon?: ReactNode;
  };
  secondaryActions?: ReactNode;
  systray?: ReactNode;
  /** Record pager (e.g. `1-20 / 142` with prev/next), shown before the view switcher. */
  pager?: ReactNode;
  /** Optional variant: default renders page header + toolbar card */
  variant?: 'default' | 'toolbar-only' | 'header-only';
  toolbarClassName?: string;
  children?: ReactNode;
  className?: string;
}

export function ControlPanel({
  breadcrumbs = [],
  title,
  subtitle,
  searchQuery = '',
  onSearchChange,
  searchPlaceholder = 'ابحث...',
  activeFilters = [],
  onFilterRemove,
  filterOptions = [],
  onFilterToggle,
  groupByOptions = [],
  onGroupByToggle,
  currentView,
  onViewChange,
  availableViews,
  primaryAction,
  secondaryActions,
  systray,
  pager,
  variant = 'default',
  toolbarClassName,
  children,
  className,
}: ControlPanelProps) {
  const hasHeader =
    variant !== 'toolbar-only' &&
    (breadcrumbs.length > 0 || title || primaryAction || secondaryActions || systray);

  const hasToolbar =
    variant !== 'header-only' &&
    (Boolean(onSearchChange) ||
      filterOptions.length > 0 ||
      groupByOptions.length > 0 ||
      Boolean(pager) ||
      Boolean(currentView && onViewChange) ||
      activeFilters.length > 0);

  return (
    <div data-controlpanel className={cn('flex flex-col gap-4', className)}>
      {/* Top Header Row: Breadcrumbs & Title on Right, Actions on Left (RTL) */}
      {hasHeader && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            {breadcrumbs.length > 0 && (
              <nav aria-label="مسار التنقل" className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
                {breadcrumbs.map((crumb, idx) => {
                  const isLast = idx === breadcrumbs.length - 1;
                  return (
                    <div key={idx} className="flex items-center gap-1.5">
                      {idx > 0 && (
                        <ChevronLeft aria-hidden="true" className="size-3 text-slate-400" />
                      )}
                      {crumb.href && !isLast ? (
                        <Link
                          href={crumb.href}
                          className="font-medium text-slate-500 hover:text-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                        >
                          {crumb.label}
                        </Link>
                      ) : (
                        <span
                          className={cn(
                            isLast ? 'font-semibold text-slate-700' : 'text-slate-500',
                          )}
                        >
                          {crumb.label}
                        </span>
                      )}
                    </div>
                  );
                })}
              </nav>
            )}

            {title && (
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 leading-tight">
                {title}
              </h1>
            )}

            {subtitle && (
              <p className="text-xs text-slate-500 mt-1">{subtitle}</p>
            )}
          </div>

          {/* Actions & Systray on Trailing side (Left in RTL) */}
          {(primaryAction || secondaryActions || systray) && (
            <div className="flex items-center gap-2.5">
              {secondaryActions}
              {primaryAction &&
                (primaryAction.href ? (
                  <Button
                    asChild
                    className="h-9 px-3.5 bg-primary hover:bg-primary-hover text-primary-foreground rounded-lg text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors"
                    disabled={primaryAction.disabled}
                  >
                    <Link href={primaryAction.href}>
                      {primaryAction.icon}
                      <span>{primaryAction.label}</span>
                    </Link>
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={primaryAction.onClick}
                    disabled={primaryAction.disabled}
                    className="h-9 px-3.5 bg-primary hover:bg-primary-hover text-primary-foreground rounded-lg text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors"
                  >
                    {primaryAction.icon}
                    <span>{primaryAction.label}</span>
                  </Button>
                ))}
              {systray && <div className="flex items-center gap-2">{systray}</div>}
            </div>
          )}
        </div>
      )}

      {/* Toolbar Row: Search + Active Filter Chips on Right, Filters + Group By + Pager + View Switcher on Left */}
      {hasToolbar && (
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-3 p-3 bg-white border border-border rounded-xl shadow-soft',
            toolbarClassName,
          )}
        >
          {/* Leading (Right in RTL): Search Input + Inline Active Filter Chips */}
          <div className="flex flex-wrap items-center gap-2.5 flex-1 max-w-xl">
            {onSearchChange && (
              <div className="relative w-64 sm:w-72">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                />
                <Input
                  type="search"
                  autoComplete="off"
                  spellCheck={false}
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder || 'بحث'}
                  className="h-9 ps-9 pe-3 text-xs bg-slate-50 border-slate-200 rounded-lg placeholder:text-slate-400 focus:bg-white focus:border-brand focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/15 focus-visible:ring-offset-0 focus-visible:outline-none transition-colors"
                />
              </div>
            )}

            {/* Inline Active Filter Chips */}
            {activeFilters.length > 0 && onFilterRemove && (
              <div className="flex flex-wrap items-center gap-1.5">
                {activeFilters.map((filter) => (
                  <span
                    key={filter.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200/70 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700"
                  >
                    <span>{filter.label}</span>
                    <button
                      type="button"
                      aria-label={`إزالة ${filter.label}`}
                      onClick={() => onFilterRemove(filter.id)}
                      className="rounded p-0.5 hover:bg-blue-100 transition-colors"
                    >
                      <X aria-hidden="true" className="size-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Trailing (Left in RTL): Filters, Group By, Pager, ViewSwitcher */}
          <div className="flex items-center gap-2">
            {/* Filter Dropdown */}
            {filterOptions.length > 0 && onFilterToggle && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 gap-1.5 text-xs font-medium bg-white border-slate-200 text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                  >
                    <Filter aria-hidden="true" className="size-3.5 text-slate-500" />
                    <span>فلاتر</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuLabel>تصفية النتائج</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {filterOptions.map((opt) => (
                    <DropdownMenuCheckboxItem
                      key={opt.id}
                      checked={opt.active}
                      onCheckedChange={() => onFilterToggle(opt.id)}
                    >
                      {opt.label}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {/* Group By Dropdown */}
            {groupByOptions.length > 0 && onGroupByToggle && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 gap-1.5 text-xs font-medium bg-white border-slate-200 text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                  >
                    <Layers aria-hidden="true" className="size-3.5 text-slate-500" />
                    <span>تجميع حسب</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52 max-h-60 overflow-y-auto">
                  <DropdownMenuLabel>تجميع السجلات</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {groupByOptions.map((opt) => (
                    <DropdownMenuCheckboxItem
                      key={opt.id}
                      checked={opt.active}
                      onCheckedChange={() => onGroupByToggle(opt.id)}
                    >
                      {opt.label}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {/* Record pager */}
            {pager}

            {/* View Switcher */}
            {currentView && onViewChange && (
              <ViewSwitcher
                currentView={currentView}
                onViewChange={onViewChange}
                availableViews={availableViews}
              />
            )}
          </div>
        </div>
      )}

      {children}
    </div>
  );
}
