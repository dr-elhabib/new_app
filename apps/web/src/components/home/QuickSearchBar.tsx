'use client';

import { type StudentSearchResult, formatClassCodeAr } from '@oriachad/shared';
import { CalendarDays, ListChecks, Search, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface QuickSearchBarProps {
  query: string;
  onQueryChange: (value: string) => void;
  searching: boolean;
  results: StudentSearchResult[];
  onNewStudent?: () => void;
}

export function QuickSearchBar({
  query,
  onQueryChange,
  searching,
  results,
  onNewStudent,
}: QuickSearchBarProps) {
  const trimmed = query.trim();

  return (
    <section
      aria-label="البحث السريع عن تلميذ"
      className="rounded-xl border border-border bg-card p-3 shadow-2xs"
    >
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="student-search"
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="البحث السريع عن تلميذ بالاسم أو اللقب أو رقم التعريف (حرفان على الأقل)..."
            aria-label="البحث السريع عن تلميذ"
            autoComplete="off"
            className="h-9 w-full rounded-lg border-border/80 bg-muted/30 ps-9 pe-3 text-xs sm:text-sm focus:bg-background"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onNewStudent ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onNewStudent}
              className="h-9 gap-1.5 rounded-lg text-xs"
            >
              <UserPlus className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span>تلميذ جديد</span>
            </Button>
          ) : (
            <Button asChild variant="outline" size="sm" className="h-9 gap-1.5 rounded-lg text-xs">
              <Link href="/data/students">
                <UserPlus className="size-3.5 text-muted-foreground" aria-hidden="true" />
                <span>تلميذ جديد</span>
              </Link>
            </Button>
          )}
          <Button asChild variant="outline" size="sm" className="h-9 gap-1.5 rounded-lg text-xs">
            <Link href="/program/week">
              <CalendarDays className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span>برنامج الأسبوع</span>
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="h-9 gap-1.5 rounded-lg text-xs">
            <Link href="/casework/follow-ups">
              <ListChecks className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span>المتابعات</span>
            </Link>
          </Button>
        </div>
      </div>

      <div aria-live="polite">
        {searching && <p className="mt-2 px-1 text-xs text-muted-foreground">جاري البحث…</p>}
        {!searching && trimmed.length >= 2 && results.length === 0 && (
          <p className="mt-2 px-1 text-xs text-muted-foreground">لا توجد نتائج.</p>
        )}
        {results.length > 0 && (
          <ul className="mt-2 divide-y divide-border rounded-lg border border-border/70 bg-background">
            {results.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/data/students/${s.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm transition-colors hover:bg-muted/50"
                >
                  <span className="font-medium text-foreground">{s.fullName}</span>
                  <span className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                    {s.classCode ? formatClassCodeAr(s.classCode) : 'بدون قسم'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
