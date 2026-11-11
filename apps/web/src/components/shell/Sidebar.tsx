'use client';

import type { MenuItem } from '@oriachad/shared';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function Sidebar({ items, onNavigate }: { items: MenuItem[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="القائمة الرئيسية">
      <ul className="space-y-1">
        {items.map((item) => {
          const active = item.available && pathname === item.href;
          return (
            <li key={item.key}>
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center justify-between rounded-md px-3 py-2 text-sm ${
                  active ? 'bg-brand text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>{item.labelAr}</span>
                {!item.available && <span className="text-xs text-slate-400">قريبًا</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
