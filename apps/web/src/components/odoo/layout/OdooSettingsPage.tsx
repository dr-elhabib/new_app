'use client';

import * as React from 'react';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface OdooSettingsSection {
  id: string;
  title: string;
  icon?: React.ReactNode;
  content: React.ReactNode;
}

export interface OdooSettingsPageProps {
  sections: OdooSettingsSection[];
  searchable?: boolean;
  searchPlaceholder?: string;
  onSearchChange?: (q: string) => void;
  className?: string;
}

export function OdooSettingsPage({
  sections,
  searchable = true,
  searchPlaceholder = 'بحث في الإعدادات...',
  onSearchChange,
  className,
}: OdooSettingsPageProps) {
  const [query, setQuery] = React.useState('');

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);
    onSearchChange?.(val);
  };

  const filteredSections = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sections;
    return sections.filter((s) => s.title.toLowerCase().includes(q));
  }, [sections, query]);

  return (
    <div className={cn('w-full space-y-6', className)}>
      {searchable && (
        <div className="relative w-full max-w-md">
          <span
            className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
            aria-hidden="true"
          >
            <Search className="h-4 w-4" />
          </span>
          <input
            type="search"
            value={query}
            onChange={handleSearchChange}
            placeholder={searchPlaceholder}
            className={cn(
              'w-full ps-9 pe-4 py-2 text-sm rounded-md border border-input bg-background',
              'transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
            )}
          />
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* Navigation jump list */}
        <nav className="hidden md:block col-span-1 space-y-1 border-e border-border/40 pe-4">
          {sections.map((s) => (
            <a
              key={s.id}
              href={`#section-${s.id}`}
              className={cn(
                'flex items-center gap-2 px-3 py-1.5 text-sm font-medium rounded-md text-muted-foreground',
                'hover:text-foreground hover:bg-muted/60 transition-colors'
              )}
            >
              {s.icon && <span className="text-muted-foreground">{s.icon}</span>}
              <span>{s.title}</span>
            </a>
          ))}
        </nav>

        {/* Section Contents */}
        <div className="col-span-1 md:col-span-3 space-y-8">
          {filteredSections.map((section) => (
            <section
              key={section.id}
              id={`section-${section.id}`}
              className="space-y-4 rounded-lg border border-border/60 bg-card p-5"
            >
              <div className="flex items-center gap-2 border-b border-border/40 pb-2">
                {section.icon && (
                  <span className="text-primary">{section.icon}</span>
                )}
                <h2 className="text-base font-semibold text-foreground">
                  {section.title}
                </h2>
              </div>
              <div>{section.content}</div>
            </section>
          ))}
          {filteredSections.length === 0 && (
            <div className="p-8 text-center text-sm text-muted-foreground">
              لا توجد أقسام مطابقة للبحث
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
