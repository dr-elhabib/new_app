'use client';

import { ArrowUpLeft, Calendar, ChevronLeft, ChevronRight, History, MessageSquare, PenLine } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  ActivitySchedulerDialog,
  type ScheduledActivityPayload,
} from './ActivitySchedulerDialog';

export interface ChatterActivity {
  id: string;
  author: string;
  date: string;
  content: string;
  title?: string;
  href?: string;
  type?: 'note' | 'interview' | 'system' | 'activity';
}

function formatChatterDate(raw: string): string {
  if (!raw || !raw.includes('T')) return raw;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  try {
    const datePart = new Intl.DateTimeFormat('ar-DZ', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(parsed);
    const timePart = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(parsed);
    return `${datePart} - ${timePart}`;
  } catch {
    return raw;
  }
}

export interface ChatterProps {
  activities?: ChatterActivity[];
  onLogNote?: () => void;
  onScheduleActivity?: () => void;
  onAddScheduledActivity?: (activity: ScheduledActivityPayload) => void;
  className?: string;
}

export function Chatter({
  activities = [],
  onLogNote,
  onScheduleActivity,
  onAddScheduledActivity,
  className,
}: ChatterProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [schedulerOpen, setSchedulerOpen] = useState(false);
  const [filterType, setFilterType] = useState<'all' | 'interview' | 'note'>('all');

  const filteredActivities = useMemo(() => {
    if (filterType === 'all') return activities;
    if (filterType === 'interview') return activities.filter((a) => a.type === 'interview');
    return activities.filter((a) => a.type !== 'interview');
  }, [activities, filterType]);

  const handleScheduleClick = () => {
    if (onScheduleActivity) {
      onScheduleActivity();
    } else {
      setSchedulerOpen(true);
    }
  };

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
      {/* Top Title & Collapse */}
      <div className="flex items-center justify-between border-b border-border/60 pb-3">
        <div className="flex items-center gap-2">
          <History aria-hidden="true" className="size-4 text-muted-foreground" />
          <h3 className="text-xs font-bold text-foreground">سجل الأنشطة والملاحظات</h3>
          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground tabular-nums">
            {activities.length}
          </span>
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

      {/* Action Buttons */}
      {(onLogNote || onScheduleActivity || onAddScheduledActivity) && (
        <div className="mt-3 grid grid-cols-2 gap-2 border-b border-border/60 pb-3">
          {onLogNote && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onLogNote}
              className="h-8 gap-1.5 rounded-lg px-2.5 text-xs font-medium"
            >
              <PenLine aria-hidden="true" className="size-3.5 text-primary" />
              <span>تسجيل ملاحظة</span>
            </Button>
          )}

          {(onScheduleActivity || onAddScheduledActivity) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleScheduleClick}
              className="h-8 gap-1.5 rounded-lg px-2.5 text-xs font-medium"
            >
              <Calendar aria-hidden="true" className="size-3.5 text-primary" />
              <span>جدولة نشاط</span>
            </Button>
          )}
        </div>
      )}

      {/* Filter Tabs */}
      {activities.length > 0 && (
        <div className="mt-3 flex items-center gap-1.5">
          {[
            { id: 'all' as const, label: 'الكل' },
            { id: 'interview' as const, label: 'مقابلات' },
            { id: 'note' as const, label: 'ملاحظات' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterType(tab.id)}
              className={cn(
                'rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors',
                filterType === tab.id
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {/* Timeline Feed */}
      <div className="mt-3 flex flex-1 flex-col gap-3 overflow-y-auto">
        {filteredActivities.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center text-xs text-muted-foreground">
            <MessageSquare aria-hidden="true" className="mb-2 size-6 stroke-1 text-muted-foreground/60" />
            <p>لا توجد أنشطة مسجلة بعد</p>
          </div>
        ) : (
          <div className="relative space-y-3 ps-3 before:absolute before:bottom-2 before:start-1 before:top-2 before:w-0.5 before:bg-border">
            {filteredActivities.map((act) => {
              const tagParts = act.content.includes('•')
                ? act.content.split('•').map((s) => s.trim()).filter(Boolean)
                : null;
              return (
                <div key={act.id} className="relative flex flex-col gap-1.5 text-xs">
                  {/* Node Dot */}
                  <div
                    className={cn(
                      'absolute -start-3 top-2 size-2 rounded-full border-2 border-card',
                      act.type === 'interview'
                        ? 'bg-emerald-500'
                        : act.type === 'activity'
                          ? 'bg-amber-500'
                          : 'bg-primary',
                    )}
                  />
                  <div className="rounded-xl border border-border/80 bg-card p-3 shadow-2xs space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                      <span className="font-semibold text-foreground">{act.author}</span>
                      <span className="tabular-nums text-[10px]">{formatChatterDate(act.date)}</span>
                    </div>
                    {act.title && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-xs text-foreground">{act.title}</span>
                        {act.href && (
                          <Link
                            href={act.href}
                            className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-primary hover:underline shrink-0"
                          >
                            <span>عرض</span>
                            <ArrowUpLeft className="size-3" />
                          </Link>
                        )}
                      </div>
                    )}
                    {tagParts ? (
                      <div className="flex flex-wrap gap-1.5">
                        {tagParts.map((part, idx) => (
                          <span
                            key={idx}
                            className="rounded-md border border-border/80 bg-muted/40 px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
                          >
                            • {part}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="leading-relaxed text-foreground whitespace-pre-wrap">{act.content}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {onAddScheduledActivity && (
        <ActivitySchedulerDialog
          open={schedulerOpen}
          onOpenChange={setSchedulerOpen}
          onSchedule={onAddScheduledActivity}
        />
      )}
    </aside>
  );
}
