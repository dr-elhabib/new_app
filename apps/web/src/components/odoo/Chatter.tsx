'use client';

import { Calendar, ChevronLeft, ChevronRight, MessageSquare, PenLine } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface ChatterActivity {
  id: string;
  author: string;
  date: string;
  content: string;
  type?: 'note' | 'interview' | 'system';
}

export interface ChatterProps {
  activities?: ChatterActivity[];
  onLogNote?: () => void;
  onScheduleActivity?: () => void;
  className?: string;
}

export function Chatter({
  activities = [],
  onLogNote,
  onScheduleActivity,
  className,
}: ChatterProps) {
  const [collapsed, setCollapsed] = useState(false);

  if (collapsed) {
    return (
      <aside
        data-chatter
        aria-label="سجل المتابعة والأنشطة"
        className={cn('flex flex-col items-center py-4', className)}
      >
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="إظهار سجل الأنشطة"
          onClick={() => setCollapsed(false)}
          className="gap-1.5 text-xs shadow-2xs"
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
          <span>سجل الأنشطة ({activities.length})</span>
        </Button>
      </aside>
    );
  }

  return (
    <aside
      data-chatter
      aria-label="سجل المتابعة والأنشطة"
      className={cn(
        'flex w-full flex-col rounded-xl border border-border bg-card/60 p-4 shadow-2xs transition-colors lg:w-80 shrink-0',
        className,
      )}
    >
      {/* Top Header Actions */}
      <div className="flex items-center justify-between border-b border-border/60 pb-3">
        <div className="flex items-center gap-1.5">
          {onLogNote && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onLogNote}
              className="h-8 gap-1.5 px-2.5 text-xs"
            >
              <PenLine aria-hidden="true" className="size-3.5 text-primary" />
              <span>تسجيل ملاحظة</span>
            </Button>
          )}

          {onScheduleActivity && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onScheduleActivity}
              className="h-8 gap-1.5 px-2.5 text-xs"
            >
              <Calendar aria-hidden="true" className="size-3.5 text-primary" />
              <span>جدولة نشاط</span>
            </Button>
          )}
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="إخفاء سجل الأنشطة"
          onClick={() => setCollapsed(true)}
          className="size-7 rounded-md text-muted-foreground hover:bg-muted"
        >
          <ChevronRight aria-hidden="true" className="size-4" />
        </Button>
      </div>

      {/* Timeline Feed */}
      <div className="mt-4 flex flex-1 flex-col gap-3 overflow-y-auto">
        {activities.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center text-xs text-muted-foreground">
            <MessageSquare aria-hidden="true" className="mb-2 size-6 stroke-1 text-muted-foreground/60" />
            <p>لا توجد أنشطة مسجلة بعد</p>
          </div>
        ) : (
          <div className="relative space-y-3 ps-3 before:absolute before:bottom-2 before:start-1 before:top-2 before:w-0.5 before:bg-border">
            {activities.map((act) => (
              <div key={act.id} className="relative flex flex-col gap-1 text-xs">
                {/* Node Dot */}
                <div className="absolute -start-3 top-1 size-2 rounded-full border-2 border-card bg-primary" />
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span className="font-semibold text-foreground">{act.author}</span>
                  <span className="tabular-nums">{act.date}</span>
                </div>
                <div className="rounded-lg border border-border/80 bg-card p-2.5 shadow-2xs">
                  <p className="leading-relaxed text-foreground whitespace-pre-wrap">{act.content}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
