'use client';

import { useEffect, useState } from 'react';
import { CalendarDays, ChevronDown } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { getSelectedYearId, setSelectedYearId } from '@/lib/session';

interface Year {
  id: number;
  label: string;
}

export function YearSelector({ currentYearId }: { currentYearId: number | null }) {
  const [years, setYears] = useState<Year[]>([]);
  const selected = getSelectedYearId() ?? currentYearId;

  useEffect(() => {
    apiFetch<Year[]>('/school-years')
      .then(setYears)
      .catch(() => setYears([]));
  }, []);

  if (years.length === 0) return null;

  const isPast = selected !== null && selected !== currentYearId;

  return (
    <label
      className={`group relative inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs transition-all cursor-pointer shadow-3xs ${
        isPast
          ? 'border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200'
          : 'border-border/70 bg-muted/30 hover:bg-muted/60 text-foreground'
      }`}
    >
      <CalendarDays
        className={`size-3.5 shrink-0 ${isPast ? 'text-amber-600 dark:text-amber-400' : 'text-primary'}`}
        aria-hidden="true"
      />
      <span className="hidden sm:inline font-medium text-muted-foreground text-[11px]">
        السنة الدراسية
      </span>
      <span className="sr-only">السنة الدراسية</span>
      <select
        aria-label="السنة الدراسية"
        value={selected ?? ''}
        onChange={(e) => {
          const id = Number(e.target.value);
          setSelectedYearId(id === currentYearId ? null : id);
          window.location.reload();
        }}
        className="bg-transparent font-semibold text-foreground text-xs cursor-pointer focus:outline-none pe-3 py-0.5 appearance-none"
      >
        {years.map((y) => (
          <option key={y.id} value={y.id} className="bg-popover text-popover-foreground">
            {y.label} {y.id === currentYearId ? '(الحالية)' : ''}
          </option>
        ))}
      </select>
      <ChevronDown
        className="size-3 text-muted-foreground pointer-events-none -ms-2 opacity-70 group-hover:opacity-100 transition-opacity"
        aria-hidden="true"
      />
    </label>
  );
}
