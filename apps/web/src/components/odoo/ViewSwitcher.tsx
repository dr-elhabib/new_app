'use client';

import { Calendar, FileText, LayoutGrid, List, TableProperties } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type OdooViewType = 'list' | 'kanban' | 'form' | 'calendar' | 'pivot';

export interface ViewSwitcherProps {
  currentView: OdooViewType;
  onViewChange: (view: OdooViewType) => void;
  availableViews?: OdooViewType[];
  className?: string;
}

export function ViewSwitcher({
  currentView,
  onViewChange,
  availableViews = ['list', 'kanban'],
  className,
}: ViewSwitcherProps) {
  const viewsConfig = [
    { type: 'list' as const, label: 'عرض الجدول', icon: List },
    { type: 'kanban' as const, label: 'عرض البطاقات', icon: LayoutGrid },
    { type: 'form' as const, label: 'عرض الاستمارة', icon: FileText },
    { type: 'calendar' as const, label: 'عرض التقويم', icon: Calendar },
    { type: 'pivot' as const, label: 'عرض المحور', icon: TableProperties },
  ];

  return (
    <div
      role="group"
      aria-label="أنماط العرض"
      className={cn(
        'inline-flex items-center gap-0.5 rounded-lg border border-border bg-muted/40 p-0.5 select-none',
        className,
      )}
    >
      {viewsConfig
        .filter((v) => availableViews.includes(v.type))
        .map(({ type, label, icon: Icon }) => {
          const active = currentView === type;
          return (
            <Button
              key={type}
              type="button"
              variant={active ? 'secondary' : 'ghost'}
              size="icon"
              aria-label={label}
              aria-pressed={active}
              onClick={() => onViewChange(type)}
              className={cn(
                'size-8 rounded-md transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                active
                  ? 'bg-card text-foreground shadow-xs font-semibold'
                  : 'text-muted-foreground hover:bg-card/60 hover:text-foreground',
              )}
            >
              <Icon aria-hidden="true" className="size-4" />
            </Button>
          );
        })}
    </div>
  );
}
