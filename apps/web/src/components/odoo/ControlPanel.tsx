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
  };
  secondaryActions?: ReactNode;
  systray?: ReactNode;
  /** Record pager (e.g. `1-20 / 142` with prev/next), shown before the view switcher. */
  pager?: ReactNode;
  children?: ReactNode;
  className?: string;
}

export function ControlPanel({
  breadcrumbs = [],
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
  children,
  className,
}: ControlPanelProps) {
  return (
    <div
      data-controlpanel
      className={cn(
        'sticky top-0 z-20 flex flex-col gap-2.5 border-b border-border bg-card/95 px-4 py-2.5 shadow-xs backdrop-blur',
        className,
      )}
    >
      {/* Top Row: Breadcrumbs & Primary Actions on Right, Search & Systray on Left (RTL) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Leading: Breadcrumbs */}
        <nav aria-label="مسار التنقل" className="flex items-center gap-1.5 text-sm">
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <div key={idx} className="flex items-center gap-1.5">
                {idx > 0 && (
                  <ChevronLeft aria-hidden="true" className="size-3.5 text-muted-foreground/60" />
                )}
                {crumb.href && !isLast ? (
                  <Link
                    href={crumb.href}
                    className="font-medium text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span
                    className={cn(
                      'font-semibold',
                      isLast ? 'text-foreground' : 'text-muted-foreground',
                    )}
                  >
                    {crumb.label}
                  </span>
                )}
              </div>
            );
          })}
        </nav>

        {/* Trailing: Systray controls (Notifications, Year, Profile) */}
        {systray && <div className="flex items-center gap-2 ms-auto">{systray}</div>}
      </div>

      {/* Bottom Row: Actions + Search & Filters + View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Actions Group */}
        <div className="flex items-center gap-2">
          {primaryAction &&
            (primaryAction.href ? (
              <Button asChild size="sm" disabled={primaryAction.disabled}>
                <Link href={primaryAction.href}>{primaryAction.label}</Link>
              </Button>
            ) : (
              <Button size="sm" type="button" onClick={primaryAction.onClick} disabled={primaryAction.disabled}>
                {primaryAction.label}
              </Button>
            ))}
          {secondaryActions}
        </div>

        {/* Search, Filter Facets, and ViewSwitcher */}
        <div className="flex flex-1 flex-wrap items-center justify-end gap-2 max-w-2xl">
          {onSearchChange && (
            <div className="relative min-w-[200px] flex-1 max-w-sm">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                type="search"
                autoComplete="off"
                spellCheck={false}
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder || 'بحث'}
                className="h-8 ps-8 pe-3 text-xs"
              />
            </div>
          )}

          {/* Filter Dropdown */}
          {filterOptions.length > 0 && onFilterToggle && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
                  <Filter aria-hidden="true" className="size-3.5" />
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
                <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
                  <Layers aria-hidden="true" className="size-3.5" />
                  <span>تجميع حسب</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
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

      {/* Active Filter Chips Bar */}
      {activeFilters.length > 0 && onFilterRemove && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {activeFilters.map((filter) => (
            <span
              key={filter.id}
              className="inline-flex items-center gap-1 rounded-md bg-secondary/80 px-2 py-0.5 text-xs font-medium text-secondary-foreground"
            >
              <span>{filter.label}</span>
              <button
                type="button"
                aria-label={`إزالة ${filter.label}`}
                onClick={() => onFilterRemove(filter.id)}
                className="rounded-full p-0.5 hover:bg-secondary transition-colors"
              >
                <X aria-hidden="true" className="size-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {children}
    </div>
  );
}
