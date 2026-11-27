'use client';

import { AlignJustify, CalendarRange, Layers, Search } from 'lucide-react';
import { CATEGORY_FILTERS } from './year-program-helpers';

export interface YearProgramToolbarProps {
  search: string;
  onSearchChange: (q: string) => void;
  categoryCode: string;
  onCategoryChange: (code: string) => void;
  groupByTerm: boolean;
  onToggleGroupByTerm: () => void;
  view: 'timeline' | 'list';
  onViewChange: (view: 'timeline' | 'list') => void;
}

export function YearProgramToolbar({
  search,
  onSearchChange,
  categoryCode,
  onCategoryChange,
  groupByTerm,
  onToggleGroupByTerm,
  view,
  onViewChange,
}: YearProgramToolbarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 shadow-2xs">
      <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
        <div className="relative w-full sm:w-64">
          <Search
            className="h-4 w-4 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden
          />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="بحث في مهام البرنامج السنوي..."
            aria-label="بحث في مهام البرنامج السنوي"
            className="h-9 w-full rounded-lg border border-input bg-background ps-9 pe-3 text-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="تصنيف البطاقة">
          {CATEGORY_FILTERS.map((cat) => {
            const active = categoryCode === cat.code;
            return (
              <button
                key={cat.code || 'ALL'}
                type="button"
                aria-pressed={active}
                onClick={() => onCategoryChange(cat.code)}
                className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors border ${
                  active
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background text-muted-foreground border-border hover:bg-muted hover:text-foreground'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={groupByTerm}
          onClick={onToggleGroupByTerm}
          className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
            groupByTerm
              ? 'bg-primary text-primary-foreground border-primary'
              : 'bg-background text-foreground border-border hover:bg-muted'
          }`}
        >
          <Layers className="h-3.5 w-3.5" aria-hidden />
          <span>تجميع حسب الفصل</span>
        </button>

        <div
          className="flex rounded-lg border border-border overflow-hidden text-xs bg-background"
          role="tablist"
          aria-label="طريقة العرض"
        >
          <button
            type="button"
            role="tab"
            aria-selected={view === 'timeline'}
            onClick={() => onViewChange('timeline')}
            className={`inline-flex h-9 items-center gap-1.5 px-3 font-medium transition-colors ${
              view === 'timeline'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            <CalendarRange className="h-3.5 w-3.5" aria-hidden />
            <span>الخط الزمني</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'list'}
            onClick={() => onViewChange('list')}
            className={`inline-flex h-9 items-center gap-1.5 px-3 font-medium transition-colors ${
              view === 'list'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            <AlignJustify className="h-3.5 w-3.5" aria-hidden />
            <span>القائمة</span>
          </button>
        </div>
      </div>
    </div>
  );
}
