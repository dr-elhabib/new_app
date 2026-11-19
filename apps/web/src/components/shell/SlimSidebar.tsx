'use client';

import { groupMenu, type MenuItem } from '@oriachad/shared';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { navIcon } from './nav-icons';

function isActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SlimSidebar({
  items,
  onNavigate,
  className,
}: {
  items: MenuItem[];
  onNavigate?: () => void;
  className?: string;
}) {
  const pathname = usePathname();
  const [expanded, setExpanded] = useState(false);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const sections = groupMenu(items);

  // Auto-expand any group when navigation leads to an active child inside it
  useEffect(() => {
    const activeGroup = sections.find((section) =>
      section.items.some((item) => item.available && isActive(pathname, item.href)),
    )?.group;

    if (activeGroup) {
      setCollapsedSections((prev) =>
        prev[activeGroup] ? { ...prev, [activeGroup]: false } : prev,
      );
    }
  }, [pathname, sections]);

  return (
    <nav
      aria-label="القائمة الجانبية السريعة"
      className={cn(
        'relative flex flex-col items-center border-s border-border bg-card/95 py-3 transition-[width,padding] duration-200 select-none backdrop-blur',
        expanded ? 'w-56 px-2' : 'w-16 px-1.5',
        className,
      )}
    >
      <div className="mb-2 flex w-full justify-end px-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="تبديل عرض القائمة"
          className="size-7 rounded-md text-muted-foreground hover:bg-muted"
          onClick={() => setExpanded((prev) => !prev)}
        >
          {expanded ? (
            <ChevronRight aria-hidden="true" className="size-4" />
          ) : (
            <ChevronLeft aria-hidden="true" className="size-4" />
          )}
        </Button>
      </div>

      <div className="flex w-full flex-col gap-2 overflow-y-auto overflow-x-hidden">
        {sections.map((section, sIdx) => {
          // Collapsed rail mode (w-16)
          if (!expanded) {
            return (
              <div key={section.group} className="flex flex-col items-center w-full">
                {sIdx > 0 && (
                  <hr
                    role="separator"
                    aria-label={`فاصل ${section.labelAr}`}
                    className="my-1.5 w-8 border-border/60"
                  />
                )}
                <ul className="flex w-full flex-col gap-1.5 items-center">
                  {section.items.map((item) => {
                    const Icon = navIcon(item.key);
                    const active = item.available && isActive(pathname, item.href);
                    return (
                      <li key={item.key} className="w-full flex justify-center">
                        <Link
                          href={item.href}
                          onClick={onNavigate}
                          aria-current={active ? 'page' : undefined}
                          title={item.labelAr}
                          className={cn(
                            'group flex size-9 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            active
                              ? 'bg-primary text-primary-foreground shadow-sm font-semibold'
                              : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                            !item.available && 'opacity-50 cursor-not-allowed',
                          )}
                        >
                          <Icon aria-hidden="true" className="size-5 shrink-0" />
                          <span className="sr-only">{item.labelAr}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          }

          // Expanded sidebar mode (w-56)
          if (section.group === 'main') {
            return (
              <div key={section.group} className="w-full">
                <ul className="flex w-full flex-col gap-1">
                  {section.items.map((item) => {
                    const Icon = navIcon(item.key);
                    const active = item.available && isActive(pathname, item.href);
                    return (
                      <li key={item.key} className="w-full">
                        <Link
                          href={item.href}
                          onClick={onNavigate}
                          aria-current={active ? 'page' : undefined}
                          title={item.labelAr}
                          className={cn(
                            'group flex items-center gap-2.5 rounded-lg py-2 px-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            active
                              ? 'bg-primary text-primary-foreground shadow-sm font-semibold'
                              : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                            !item.available && 'opacity-50 cursor-not-allowed',
                          )}
                        >
                          <Icon aria-hidden="true" className="size-5 shrink-0" />
                          <span className="truncate text-sm">{item.labelAr}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          }

          const isOpen = !collapsedSections[section.group];

          return (
            <div key={section.group} className="w-full flex flex-col gap-1">
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`slim-section-${section.group}`}
                onClick={() =>
                  setCollapsedSections((prev) => ({
                    ...prev,
                    [section.group]: isOpen,
                  }))
                }
                className="flex w-full items-center justify-between px-2.5 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors rounded-md hover:bg-muted/50 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="truncate">{section.labelAr}</span>
                {isOpen ? (
                  <ChevronDown className="size-3.5 text-muted-foreground/70 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronLeft className="size-3.5 text-muted-foreground/70 shrink-0" aria-hidden="true" />
                )}
              </button>

              <ul
                id={`slim-section-${section.group}`}
                hidden={!isOpen}
                className={cn('flex w-full flex-col gap-1 ps-1', !isOpen && 'hidden')}
              >
                {section.items.map((item) => {
                  const Icon = navIcon(item.key);
                  const active = item.available && isActive(pathname, item.href);
                  return (
                    <li key={item.key} className="w-full">
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        aria-current={active ? 'page' : undefined}
                        title={item.labelAr}
                        className={cn(
                          'group flex items-center gap-2.5 rounded-lg py-2 px-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          active
                            ? 'bg-primary text-primary-foreground shadow-sm font-semibold'
                            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                          !item.available && 'opacity-50 cursor-not-allowed',
                        )}
                      >
                        <Icon aria-hidden="true" className="size-4 shrink-0" />
                        <span className="truncate text-xs font-medium">{item.labelAr}</span>
                        {!item.available && (
                          <span className="ms-auto text-[10px] text-muted-foreground">قريبًا</span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </nav>
  );
}
