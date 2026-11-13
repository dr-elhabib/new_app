'use client';

import { groupMenu, type MenuItem } from '@oriachad/shared';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { navIcon } from './nav-icons';

function isActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar({ items, onNavigate }: { items: MenuItem[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  const sections = groupMenu(items);

  return (
    <nav aria-label="القائمة الرئيسية" className="space-y-4">
      {sections.map((section) => (
        <div key={section.group}>
          <p className="mb-1 px-3 text-xs font-semibold text-muted-foreground">{section.labelAr}</p>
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
      ))}
    </nav>
  );
}
