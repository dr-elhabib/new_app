import { BarChart3, CalendarCheck, Users } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const HIGHLIGHTS = [
  {
    icon: Users,
    text: 'متابعة شاملة للتلاميذ والملفات الفردية في مكان واحد',
  },
  {
    icon: CalendarCheck,
    text: 'تنظيم المقابلات، البرامج والأنشطة التربوية بمرونة',
  },
  {
    icon: BarChart3,
    text: 'تقارير وإحصائيات دقيقة لدعم قرار مستشار التوجيه',
  },
] as const;

function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-foreground/12 ring-1 ring-primary-foreground/20',
        className,
      )}
    >
      <img
        src="/images/logo-image.png"
        alt=""
        aria-hidden="true"
        width={28}
        height={28}
        className="size-7 object-contain"
      />
    </span>
  );
}

function AuthModeTabs({ activeMode }: { activeMode: 'login' | 'signup' }) {
  return (
    <nav
      aria-label="التنقل بين تسجيل الدخول وإنشاء حساب"
      className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-muted/80 p-1 ring-1 ring-border/60"
    >
      <Link
        href="/login"
        aria-current={activeMode === 'login' ? 'page' : undefined}
        className={cn(
          'rounded-lg px-3 py-2 text-center text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          activeMode === 'login'
            ? 'bg-card font-semibold text-foreground shadow-sm'
            : 'text-muted-foreground hover:text-foreground',
        )}
      >
        تسجيل الدخول
      </Link>
      <Link
        href="/signup"
        aria-current={activeMode === 'signup' ? 'page' : undefined}
        className={cn(
          'rounded-lg px-3 py-2 text-center text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          activeMode === 'signup'
            ? 'bg-card font-semibold text-foreground shadow-sm'
            : 'text-muted-foreground hover:text-foreground',
        )}
      >
        إنشاء حساب جديد
      </Link>
    </nav>
  );
}

export function AuthShell({
  title,
  subtitle,
  activeMode,
  wide = false,
  children,
}: {
  title: string;
  subtitle?: string;
  activeMode?: 'login' | 'signup';
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-screen bg-background lg:grid lg:grid-cols-2"
    >
      <aside
        aria-hidden="true"
        className="relative hidden flex-col justify-between overflow-hidden bg-primary p-10 text-primary-foreground lg:flex xl:p-12"
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 85% 15%, rgba(255,255,255,0.12), transparent 50%), radial-gradient(circle at 15% 85%, rgba(16,185,129,0.16), transparent 50%)',
          }}
        />

        <div className="relative flex items-center gap-3.5">
          <BrandMark />
          <div className="flex flex-col">
            <span translate="no" className="font-display text-2xl font-bold tracking-tight">
              أوريٌاشاد
            </span>
            <span className="text-xs text-primary-foreground/75">منصة التوجيه والإرشاد المدرسي</span>
          </div>
        </div>

        <div className="relative space-y-6">
          <div className="space-y-3">
            <p className="font-display text-3xl font-bold leading-snug xl:text-4xl">
              منصة مستشار التوجيه والإرشاد المدرسي
            </p>
            <p className="max-w-md text-sm leading-7 text-primary-foreground/80">
              بيئة عمل متكاملة لمتابعة التلاميذ، تسيير البرامج، توثيق المقابلات وإعداد التقارير
              بالعربية ومن اليمين إلى اليسار.
            </p>
          </div>

          <ul className="space-y-3 pt-2">
            {HIGHLIGHTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm text-primary-foreground/90">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-foreground/10 ring-1 ring-primary-foreground/15">
                  <Icon className="size-4" />
                </span>
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-primary-foreground/65">
          نظام رقمي مخصص لمستشاري التوجيه والإرشاد المدرسي والمهني
        </p>
      </aside>

      <div className="flex min-h-screen flex-col justify-center px-4 py-8 sm:px-8">
        <div className={cn('mx-auto w-full', wide ? 'max-w-lg' : 'max-w-md')}>
          <div className="mb-6 flex flex-col items-center gap-2 lg:hidden">
            <img
              src="/images/logo.png"
              alt="شعار أوريٌاشاد"
              width={96}
              height={96}
              className="h-20 w-auto object-contain"
            />
          </div>

          <Card className="border-border/80 p-6 shadow-sm sm:p-8">
            {activeMode ? <AuthModeTabs activeMode={activeMode} /> : null}
            <div className="mb-6 space-y-1 text-start">
              <h1 className="font-display text-2xl font-bold text-foreground">{title}</h1>
              {subtitle ? <p className="text-sm text-muted-foreground">{subtitle}</p> : null}
            </div>
            {children}
          </Card>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            <Link href="/" className="transition-colors hover:text-foreground hover:underline">
              العودة إلى الصفحة الرئيسية
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
