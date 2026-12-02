'use client';

import Link from 'next/link';
import { studioUrl } from '@/lib/studio-url';
import { CalendarDays, FileText, Layers, Printer } from 'lucide-react';
import type { SchoolYearDto } from '@oriachad/shared';

export interface YearProgramHeaderProps {
  year: SchoolYearDto | null;
  onBuild: () => void;
}

export function YearProgramHeader({ year, onBuild }: YearProgramHeaderProps) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <nav aria-label="مسار التنقل" className="text-xs text-muted-foreground mb-1 flex items-center gap-1.5">
          <span>التخطيط والمتابعة</span>
          <span aria-hidden>/</span>
          <span className="font-semibold text-foreground">البرنامج السنوي</span>
        </nav>
        <h1 className="text-2xl font-bold text-foreground tracking-tight">البرنامج السنوي</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          مخطط تنفيذ البطاقات التقنية والأنشطة الإرشادية للموسم الدراسي{' '}
          <span className="tabular-nums font-medium">{year?.label ?? ''}</span>
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onBuild}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs"
        >
          <Layers className="h-3.5 w-3.5" aria-hidden />
          <span>بناء من البطاقات</span>
        </button>
        <Link
          href="/casework/cards"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted transition-colors shadow-2xs"
        >
          <FileText className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
          <span>البطاقات التقنية</span>
        </Link>
        <Link
          href="/program/week"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted transition-colors shadow-2xs"
        >
          <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
          <span>البرنامج الأسبوعي</span>
        </Link>
        <Link
          href={studioUrl('program-year', '/program/year', 'البرنامج السنوي', '/program/year')}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted transition-colors shadow-2xs"
        >
          <Printer className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
          <span>طباعة</span>
        </Link>
      </div>
    </header>
  );
}
