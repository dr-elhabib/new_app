'use client';

import { groupMenu, type MenuItem } from '@oriachad/shared';
import { ChevronDown, ChevronLeft, PanelRightClose, PanelRightOpen } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { navIcon } from './nav-icons';

function isActive(pathname: string, href: string): boolean {
  if (href === '/' || href === '/admin') return pathname === href;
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
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});
  const sections = groupMenu(items);

  const activeGroup = sections.find(
    (section) =>
      section.group !== 'main' &&
      section.items.some((item) => item.available && isActive(pathname, item.href)),
  )?.group;

  // Auto-expand when navigation enters a different group, without blocking manual collapse
  useEffect(() => {
    if (activeGroup) {
      setOpenSections((prev) =>
        prev[activeGroup] ? prev : { ...prev, [activeGroup]: true },
      );
    }
  }, [activeGroup]);

  return (
    <nav
      aria-label="القائمة الجانبية السريعة"
      className={cn(
        'relative flex flex-col items-center border-s border-border bg-card/95 py-3 transition-[width,padding] duration-200 select-none backdrop-blur',
        expanded ? 'w-56 lg:w-64 px-3' : 'w-16 px-1.5',
        className,
      )}
    >
      <div className={cn("mb-2 flex w-full items-center px-1", expanded ? "justify-between" : "justify-center")}>
        {expanded && (
          <span className="text-[11px] font-semibold text-muted-foreground/80 px-1.5 select-none">
            القائمة الرئيسية
          </span>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="تبديل عرض القائمة"
          className="size-7 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          onClick={() => setExpanded((prev) => !prev)}
        >
          {expanded ? (
            <PanelRightClose aria-hidden="true" className="size-4" />
          ) : (
            <PanelRightOpen aria-hidden="true" className="size-4" />
          )}
        </Button>
      </div>

      <div className="flex flex-1 min-h-0 w-full flex-col gap-2 overflow-y-auto overflow-x-hidden">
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
                            'group flex h-9 items-center gap-2.5 rounded-lg px-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            active
                              ? 'bg-primary text-primary-foreground shadow-2xs font-semibold'
                              : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                            !item.available && 'opacity-50 cursor-not-allowed',
                          )}
                        >
                          <Icon aria-hidden="true" className="size-4 shrink-0" />
                          <span className="truncate text-sm">{item.labelAr}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          }

          const isOpen = Boolean(openSections[section.group]);

          return (
            <div key={section.group} className="w-full flex flex-col gap-1">
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`slim-section-${section.group}`}
                onClick={() =>
                  setOpenSections((prev) => ({
                    ...prev,
                    [section.group]: !isOpen,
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
                          'group flex h-9 items-center gap-2.5 rounded-lg px-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          active
                            ? 'bg-primary text-primary-foreground shadow-2xs font-semibold'
                            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                          !item.available && 'opacity-50 cursor-not-allowed',
                        )}
                      >
                        <Icon aria-hidden="true" className="size-4 shrink-0" />
                        <span className="truncate text-xs font-medium">{item.labelAr}</span>
                        {!item.available && (
                          <span className="ms-auto text-[10px] font-medium bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                            قريبًا
                          </span>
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
