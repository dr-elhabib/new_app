'use client';

import { type MenuItem } from '@oriachad/shared';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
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

  return (
    <nav
      aria-label="القائمة الجانبية السريعة"
      className={cn(
        'relative flex flex-col items-center border-s border-border bg-card/95 py-3 transition-[width,padding] duration-200 select-none backdrop-blur',
        expanded ? 'w-56 px-2' : 'w-16 px-1.5',
        className,
      )}
    >
      <div className="mb-3 flex w-full justify-end px-1">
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

      <ul className="flex w-full flex-col gap-1.5">
        {items.map((item) => {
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
                  'group flex items-center gap-2.5 rounded-lg py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  expanded ? 'justify-start px-3' : 'justify-center px-0',
                  active
                    ? 'bg-primary text-primary-foreground shadow-sm font-semibold'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  !item.available && 'opacity-50 cursor-not-allowed',
                )}
              >
                <Icon aria-hidden="true" className="size-5 shrink-0" />
                {expanded && <span className="truncate text-sm">{item.labelAr}</span>}
                {!expanded && (
                  <span className="sr-only">{item.labelAr}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
