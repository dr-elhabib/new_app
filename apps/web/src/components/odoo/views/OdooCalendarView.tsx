import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface OdooCalendarEvent {
  id: string;
  title: string;
  start: string;
  end?: string;
  color?: number;
  allDay?: boolean;
}

export interface OdooCalendarViewProps {
  events: OdooCalendarEvent[];
  view?: 'month' | 'week' | 'day';
  onViewChange?: (view: 'month' | 'week' | 'day') => void;
  onEventClick?: (ev: OdooCalendarEvent) => void;
  onDateClick?: (date: string) => void;
  currentDate?: Date | string;
  className?: string;
}

const WEEKDAYS = [
  'السبت',
  'الأحد',
  'الاثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
];

const MONTH_NAMES = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

function toLocalIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const OdooCalendarView: React.FC<OdooCalendarViewProps> = ({
  events,
  view = 'month',
  onViewChange,
  onEventClick,
  onDateClick,
  currentDate,
  className,
}) => {
  const [activeDate, setActiveDate] = React.useState<Date>(() => {
    if (currentDate) {
      return typeof currentDate === 'string' ? new Date(currentDate) : currentDate;
    }
    return new Date();
  });

  const [activeView, setActiveView] = React.useState<'month' | 'week' | 'day'>(view);

  React.useEffect(() => {
    if (currentDate) {
      setActiveDate(typeof currentDate === 'string' ? new Date(currentDate) : currentDate);
    }
  }, [currentDate]);

  const year = activeDate.getFullYear();
  const month = activeDate.getMonth();

  const handlePrev = () => {
    if (activeView === 'month') {
      setActiveDate(new Date(year, month - 1, 1));
    } else if (activeView === 'week') {
      setActiveDate(new Date(year, month, activeDate.getDate() - 7));
    } else {
      setActiveDate(new Date(year, month, activeDate.getDate() - 1));
    }
  };

  const handleNext = () => {
    if (activeView === 'month') {
      setActiveDate(new Date(year, month + 1, 1));
    } else if (activeView === 'week') {
      setActiveDate(new Date(year, month, activeDate.getDate() + 7));
    } else {
      setActiveDate(new Date(year, month, activeDate.getDate() + 1));
    }
  };

  const handleToday = () => {
    setActiveDate(new Date());
  };

  const handleViewChange = (newView: 'month' | 'week' | 'day') => {
    setActiveView(newView);
    onViewChange?.(newView);
  };

  // Compute month cells
  const firstDay = new Date(year, month, 1);
  const dayOffset = (firstDay.getDay() + 1) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();

  const calendarDays: Array<{
    dayNumber: number;
    dateStr: string;
    isCurrentMonth: boolean;
  }> = [];

  // Previous month padding
  for (let i = dayOffset - 1; i >= 0; i--) {
    const d = prevMonthDays - i;
    const prevDate = new Date(year, month - 1, d);
    calendarDays.push({ dayNumber: d, dateStr: toLocalIso(prevDate), isCurrentMonth: false });
  }

  // Current month days
  for (let d = 1; d <= daysInMonth; d++) {
    const mStr = String(month + 1).padStart(2, '0');
    const dStr = String(d).padStart(2, '0');
    const dateStr = `${year}-${mStr}-${dStr}`;
    calendarDays.push({ dayNumber: d, dateStr, isCurrentMonth: true });
  }

  // Next month padding to complete grid
  const remainingCells = (7 - (calendarDays.length % 7)) % 7;
  for (let d = 1; d <= remainingCells; d++) {
    const nextDate = new Date(year, month + 1, d);
    calendarDays.push({ dayNumber: d, dateStr: toLocalIso(nextDate), isCurrentMonth: false });
  }

  const visibleDays = React.useMemo(() => {
    if (activeView === 'day') {
      const targetIso = toLocalIso(activeDate);
      return calendarDays.filter((c) => c.dateStr === targetIso);
    }
    if (activeView === 'week') {
      const satOffset = (activeDate.getDay() + 1) % 7;
      const startOfWeek = new Date(year, month, activeDate.getDate() - satOffset);
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(startOfWeek.getFullYear(), startOfWeek.getMonth(), startOfWeek.getDate() + i);
        return {
          dayNumber: d.getDate(),
          dateStr: toLocalIso(d),
          isCurrentMonth: d.getMonth() === month,
        };
      });
    }
    return calendarDays;
  }, [activeView, activeDate, calendarDays, month, year]);

  const getEventsForDate = (dateStr: string) => {
    return events.filter((ev) => ev.start.startsWith(dateStr));
  };

  return (
    <div
      className={cn(
        'w-full rounded-lg border border-border bg-card text-card-foreground shadow-sm overflow-hidden',
        className
      )}
    >
      {/* Calendar Header / Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/30 p-3">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-foreground">
            {MONTH_NAMES[month]} {year}
          </h2>
          <button
            type="button"
            onClick={handleToday}
            className="rounded border border-input bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            اليوم
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-md border border-input bg-background p-0.5">
            <button
              type="button"
              aria-label="الشهر السابق"
              onClick={handlePrev}
              className="p-1 rounded text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <ChevronRight className="h-4 w-4" />
              <span className="sr-only">السابق</span>
            </button>
            <button
              type="button"
              aria-label="الشهر التالي"
              onClick={handleNext}
              className="p-1 rounded text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <ChevronLeft className="h-4 w-4" />
              <span className="sr-only">التالي</span>
            </button>
          </div>

          <div className="flex items-center rounded-md border border-input bg-background p-0.5 text-xs">
            {(['month', 'week', 'day'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => handleViewChange(v)}
                className={cn(
                  'px-2.5 py-1 rounded font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
                  activeView === v
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {v === 'month' ? 'شهر' : v === 'week' ? 'أسبوع' : 'يوم'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Weekday Labels Grid */}
      {activeView !== 'day' && (
        <div className="grid grid-cols-7 border-b border-border bg-muted/40 text-center text-xs font-medium text-muted-foreground py-2">
          {WEEKDAYS.map((day) => (
            <div key={day} className="truncate">
              {day}
            </div>
          ))}
        </div>
      )}

      {/* Days Grid */}
      <div
        className={cn(
          'grid divide-x divide-y divide-border/60',
          activeView === 'day' ? 'grid-cols-1' : 'grid-cols-7',
        )}
      >
        {visibleDays.map((cell, idx) => {
          const dayEvents = getEventsForDate(cell.dateStr);

          return (
            <div
              key={`${cell.dateStr}-${idx}`}
              onClick={() => onDateClick?.(cell.dateStr)}
              className={cn(
                'min-h-[90px] p-1.5 flex flex-col justify-start transition-colors cursor-pointer hover:bg-muted/30 text-start',
                !cell.isCurrentMonth && 'opacity-40 bg-muted/10'
              )}
            >
              <span
                className={cn(
                  'inline-block h-6 w-6 text-center leading-6 rounded-full text-xs font-medium',
                  cell.isCurrentMonth
                    ? 'text-foreground hover:bg-muted'
                    : 'text-muted-foreground'
                )}
              >
                {cell.dayNumber}
              </span>

              <div className="mt-1 space-y-1 overflow-hidden">
                {dayEvents.map((ev) => (
                  <div
                    key={ev.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      onEventClick?.(ev);
                    }}
                    title={ev.title}
                    className="truncate rounded px-1.5 py-0.5 text-xs bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 font-medium transition-colors"
                  >
                    {ev.title}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
