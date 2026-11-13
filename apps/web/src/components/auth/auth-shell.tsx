import { GraduationCap } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';

function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={`flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground ${className ?? ''}`}
    >
      <GraduationCap aria-hidden="true" className="size-6" />
    </span>
  );
}

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-screen bg-background lg:grid lg:grid-cols-[minmax(0,1fr)_28rem]"
    >
      <aside
        aria-hidden="true"
        className="hidden flex-col justify-between bg-primary p-10 text-primary-foreground lg:flex"
      >
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-primary-foreground/10">
            <GraduationCap className="size-6" />
          </span>
          <span translate="no" className="font-display text-2xl font-semibold">
            أوريٌاشاد
          </span>
        </div>
        <div className="space-y-3">
          <p className="font-display text-3xl font-bold leading-snug">
            منصة مستشار التوجيه والإرشاد المدرسي
          </p>
          <p className="max-w-sm text-sm leading-7 text-primary-foreground/80">
            متابعة التلاميذ، البرامج، المقابلات والتقارير في مكان واحد، بالعربية ومن اليمين إلى
            اليسار.
          </p>
        </div>
        <div className="flex gap-2 opacity-60">
          <span className="h-1.5 w-10 rounded-full bg-primary-foreground/40" />
          <span className="h-1.5 w-4 rounded-full bg-primary-foreground/20" />
          <span className="h-1.5 w-4 rounded-full bg-primary-foreground/20" />
        </div>
      </aside>

      <div className="flex min-h-screen flex-col justify-center px-4 py-10 sm:px-8">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-6 flex items-center justify-center gap-3 lg:hidden">
            <BrandMark />
          </div>
          <Card className="p-6 sm:p-8">
            <div className="mb-6 space-y-1 text-start">
              <h1 className="font-display text-2xl font-bold text-foreground">{title}</h1>
              {subtitle ? <p className="text-sm text-muted-foreground">{subtitle}</p> : null}
            </div>
            {children}
          </Card>
          <p className="mt-6 text-center text-xs text-muted-foreground">
            <Link href="/" className="hover:underline">
              العودة إلى الصفحة الرئيسية
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
