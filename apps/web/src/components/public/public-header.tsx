'use client';

import { Menu, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { label: 'الرئيسية', href: '/' },
  { label: 'الميزات', href: '/features' },
  { label: 'الإشتراك', href: '/subscription' },
  { label: 'مخرجات التطبيق', href: '/outputs' },
  { label: 'المساعدة', href: '/guide' },
] as const;

function BrandLogo() {
  return (
    <Link
      href="/"
      className="flex items-center gap-2.5 rounded-xl transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary shadow-sm ring-1 ring-primary/20">
        <img
          src="/images/logo-image.png"
          alt=""
          aria-hidden="true"
          width={24}
          height={24}
          className="size-6 object-contain"
        />
      </span>
      <div className="flex flex-col text-start">
        <span translate="no" className="font-display text-lg font-bold leading-tight text-foreground">
          أوريٌاشاد
        </span>
        <span className="hidden text-[11px] leading-tight text-muted-foreground sm:block">
          منصة الإرشاد التربوي
        </span>
      </div>
    </Link>
  );
}

export function PublicHeader() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' || pathname === '/landing' : pathname === href;

  return (
    <header
      className={cn(
        'sticky top-0 z-40 w-full border-b transition-colors',
        scrolled
          ? 'border-border/80 bg-card/95 shadow-sm backdrop-blur-md'
          : 'border-transparent bg-background/85 backdrop-blur-sm',
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <BrandLogo />

        <nav aria-label="التنقل الرئيسي" className="hidden items-center gap-1 lg:flex">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? 'page' : undefined}
              className={cn(
                'rounded-lg px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                isActive(item.href)
                  ? 'bg-secondary font-semibold text-primary'
                  : 'text-foreground/80 hover:bg-muted hover:text-foreground',
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" className="hidden sm:inline-flex">
            <Link href="/signup">إنشاء حساب</Link>
          </Button>
          <Button asChild className="hidden font-semibold sm:inline-flex">
            <Link href="/login">الدخول</Link>
          </Button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            className="inline-flex size-10 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
          >
            {mobileOpen ? (
              <X aria-hidden="true" className="size-5" />
            ) : (
              <Menu aria-hidden="true" className="size-5" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <div className="border-t border-border bg-card px-4 py-4 shadow-md lg:hidden">
          <nav aria-label="قائمة الجوال" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                aria-current={isActive(item.href) ? 'page' : undefined}
                className={cn(
                  'rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive(item.href)
                    ? 'bg-secondary font-semibold text-primary'
                    : 'text-foreground/85 hover:bg-muted',
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border pt-4">
            <Button asChild variant="outline" className="w-full">
              <Link href="/signup" onClick={() => setMobileOpen(false)}>
                إنشاء حساب
              </Link>
            </Button>
            <Button asChild className="w-full font-semibold">
              <Link href="/login" onClick={() => setMobileOpen(false)}>
                الدخول
              </Link>
            </Button>
          </div>
        </div>
      ) : null}
    </header>
  );
}
