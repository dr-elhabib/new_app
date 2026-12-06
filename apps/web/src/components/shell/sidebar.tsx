'use client';

import { groupMenu, type MenuItem } from '@oriachad/shared';
import { ChevronDown, ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { navIcon } from './nav-icons';

function isActive(pathname: string, href: string): boolean {
  if (href === '/' || href === '/admin') return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar({ items, onNavigate }: { items: MenuItem[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  const sections = groupMenu(items);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});

  const activeGroup = sections.find(
    (section) =>
      section.group !== 'main' &&
      section.items.some((item) => item.available && isActive(pathname, item.href)),
  )?.group;

  // Auto-expand when navigation enters a different group, without blocking manual collapse
  useEffect(() => {
    if (activeGroup) {
      setOpenSections((prev) => (prev[activeGroup] ? prev : { ...prev, [activeGroup]: true }));
    }
  }, [activeGroup]);

  return (
    <nav aria-label="القائمة الرئيسية" className="space-y-3">
      {sections.map((section) => {
        // Main group (e.g. Home) renders as direct top-level links without collapsible accordion
        if (section.group === 'main') {
          return (
            <div key={section.group}>
              <ul aria-label={section.labelAr} className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = navIcon(item.key);
                  const active = item.available && isActive(pathname, item.href);
                  return (
                    <li key={item.key}>
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                          'flex items-center gap-2.5 rounded-md border-s-2 px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          active
                            ? 'border-primary bg-secondary font-medium text-secondary-foreground'
                            : 'border-transparent text-slate-700 hover:bg-muted',
                        )}
                      >
                        <Icon aria-hidden="true" className="size-4 shrink-0" />
                        <span className="truncate">{item.labelAr}</span>
                        {!item.available && (
                          <span className="ms-auto text-xs text-muted-foreground">قريبًا</span>
                        )}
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
          <div key={section.group} className="space-y-1">
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={`menu-section-${section.group}`}
              onClick={() =>
                setOpenSections((prev) => ({
                  ...prev,
                  [section.group]: !isOpen,
                }))
              }
              className="flex w-full items-center justify-between px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors rounded-md hover:bg-muted/50 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>{section.labelAr}</span>
              {isOpen ? (
                <ChevronDown className="size-3.5 text-muted-foreground/70" aria-hidden="true" />
              ) : (
                <ChevronLeft className="size-3.5 text-muted-foreground/70" aria-hidden="true" />
              )}
            </button>

            <ul
              id={`menu-section-${section.group}`}
              aria-label={section.labelAr}
              hidden={!isOpen}
              className={cn('space-y-0.5 ps-1', !isOpen && 'hidden')}
            >
              {section.items.map((item) => {
                const Icon = navIcon(item.key);
                const active = item.available && isActive(pathname, item.href);
                return (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex items-center gap-2.5 rounded-md border-s-2 px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        active
                          ? 'border-primary bg-secondary font-medium text-secondary-foreground'
                          : 'border-transparent text-slate-700 hover:bg-muted',
                      )}
                    >
                      <Icon aria-hidden="true" className="size-4 shrink-0" />
                      <span className="truncate">{item.labelAr}</span>
                      {!item.available && (
                        <span className="ms-auto text-xs text-muted-foreground">قريبًا</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
