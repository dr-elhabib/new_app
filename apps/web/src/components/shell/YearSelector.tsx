'use client';

import { useEffect, useState } from 'react';
import { CalendarDays, Check, ChevronDown } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { SchoolYearDto } from '@oriachad/shared';
import { getSelectedYearId, setSelectedYearId } from '@/lib/session';
import { schoolYearsService } from '@/services/school-years.service';

export function YearSelector({ currentYearId }: { currentYearId: number | null }) {
  const [years, setYears] = useState<SchoolYearDto[]>([]);
  const selected = getSelectedYearId() ?? currentYearId;

  useEffect(() => {
    schoolYearsService
      .listPublished()
      .then(setYears)
      .catch(() => setYears([]));
  }, []);

  if (years.length === 0) return null;

  const selectedYearObj = years.find((y) => y.id === selected) ?? years[0];
  const isPast = selected !== null && selected !== currentYearId;
  const isCurrent = selected === currentYearId || selected === null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="السنة الدراسية"
          className={`group inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors shadow-3xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            isPast
              ? 'border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200 hover:bg-amber-500/20'
              : 'border-border/70 bg-muted/40 hover:bg-muted/70 text-foreground'
          }`}
        >
          <CalendarDays
            className={`size-3.5 shrink-0 ${isPast ? 'text-amber-600 dark:text-amber-400' : 'text-primary'}`}
            aria-hidden="true"
          />
          <span className="font-semibold text-xs">{selectedYearObj?.label}</span>
          {isCurrent && (
            <span className="rounded bg-primary/10 px-1 py-0.5 text-[10px] font-semibold text-primary">
              الحالية
            </span>
          )}
          {isPast && (
            <span className="rounded bg-amber-500/20 px-1 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
              سابقة
            </span>
          )}
          <ChevronDown
            className="size-3 text-muted-foreground opacity-70 group-hover:opacity-100 transition-opacity"
            aria-hidden="true"
          />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-56 p-1.5 rounded-2xl border border-border bg-card/95 backdrop-blur-md shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150"
      >
        <DropdownMenuLabel className="text-xs font-semibold px-2 py-1 text-muted-foreground">
          اختر السنة الدراسية
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="my-1" />
        {years.map((y) => {
          const isThisSelected = y.id === selected;
          const isThisCurrent = y.id === currentYearId;
          return (
            <DropdownMenuItem
              key={y.id}
              onClick={() => {
                setSelectedYearId(y.id === currentYearId ? null : y.id);
                window.location.reload();
              }}
              className={`flex items-center justify-between cursor-pointer py-2 px-2.5 rounded-lg text-xs font-medium transition-colors ${
                isThisSelected
                  ? 'bg-primary/10 text-primary font-bold'
                  : 'hover:bg-muted text-foreground'
              }`}
            >
              <div className="flex items-center gap-2">
                {isThisSelected ? (
                  <Check className="size-3.5 text-primary shrink-0" aria-hidden="true" />
                ) : (
                  <div className="size-3.5 shrink-0" />
                )}
                <span>{y.label}</span>
              </div>
              {isThisCurrent && (
                <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                  الحالية
                </span>
              )}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
