'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';
import { type ProgramItemView, type StudentSearchResult, type TodayView, formatClassCodeAr } from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { SetupWizard } from '@/components/home/SetupWizard';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { dashboardService } from '@/services/dashboard.service';
import { studentsService } from '@/services/students.service';
import { formatDateRangeAr, formatDayAr } from '@/lib/dashboard-format';
import { useUrlParam } from '@/lib/use-url-param';

const TERM_AR: Record<string, string> = {
  T1: 'الفصل الأول',
  T2: 'الفصل الثاني',
  T3: 'الفصل الثالث',
};

const INTERVIEW_STATUS_AR: Record<string, string> = {
  SCHEDULED: 'مبرمجة',
  DONE: 'منجزة',
  CANCELLED: 'ملغاة',
};

function TaskRow({ item }: { item: ProgramItemView }) {
  const pct = item.progress.total
    ? Math.round((item.progress.done / item.progress.total) * 100)
    : 0;
  return (
    <li>
      <Link
        href={`/program/tasks/${item.id}`}
        className="flex flex-wrap items-center justify-between gap-2 rounded-md p-2 hover:bg-muted/50"
      >
        <span className="text-sm font-medium">{item.titleAr}</span>
        <span className="text-xs text-muted-foreground" dir="ltr">
          {formatDateRangeAr(item.plannedStart, item.plannedEnd)}
        </span>
        {item.progress.total > 0 && (
          <span className="text-xs tabular-nums text-muted-foreground">{pct}%</span>
        )}
      </Link>
    </li>
  );
}

function DashboardLoading() {
  return (
    <div className="mx-auto max-w-6xl space-y-5 p-6" aria-live="polite" aria-busy="true">
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-32" />
      </div>
      <Skeleton className="h-24 w-full" />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        </div>
        <div className="space-y-4">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      </div>
    </div>
  );
}

function DashboardContent() {
  const [data, setData] = useState<TodayView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useUrlParam('q');
  const [results, setResults] = useState<StudentSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    dashboardService
      .today(controller.signal)
      .then(setData)
      .catch((e: unknown) => {
        if (controller.signal.aborted) return;
        setError(e instanceof Error ? e.message : 'فشل تحميل صفحة اليوم.');
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = setTimeout(() => {
      studentsService
        .search(term)
        .then(setResults)
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 250);
    return () => clearTimeout(timer);
  }, [q]);

  if (error) {
    return (
      <div className="mx-auto max-w-6xl p-6">
        <div
          role="alert"
          className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error}
        </div>
      </div>
    );
  }

  if (!data) {
    return <DashboardLoading />;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-6">
      <ControlPanel
        breadcrumbs={[
          { label: 'الرئيسية', href: '/' },
          { label: 'لوحة التحكم' },
        ]}
        primaryAction={{
          label: 'برنامج السنة',
          href: '/program/year',
        }}
      />

      <div className="sr-only">
        <PageHeader
          title="اليوم"
          description={formatDayAr(data.today)}
        />
      </div>

      <SetupWizard setup={data.setup} />

      <section className="rounded-xl border border-border bg-card p-4">
        <Label htmlFor="student-search" className="font-display text-sm font-semibold">
          البحث عن تلميذ
        </Label>
        <Input
          id="student-search"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="الاسم أو رقم التعريف (حرفان على الأقل)"
          autoComplete="off"
          className="mt-2 w-full"
        />
        <div aria-live="polite" className="mt-2">
          {searching && <p className="text-xs text-muted-foreground">جاري البحث…</p>}
          {!searching && q.trim().length >= 2 && results.length === 0 && (
            <p className="text-xs text-muted-foreground">لا توجد نتائج.</p>
          )}
          {results.length > 0 && (
            <ul className="divide-y divide-border">
              {results.map((s) => (
                <li key={s.id}>
                  <Link
                    href={`/students/${s.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md p-2 text-sm hover:bg-muted/50"
                  >
                    <span className="font-medium">{s.fullName}</span>
                    <span className="text-xs text-muted-foreground">
                      {s.classCode ? formatClassCodeAr(s.classCode) : 'بدون قسم'}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <section className="rounded-xl border border-destructive/20 bg-destructive/10 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="size-4 text-destructive" aria-hidden="true" />
                  <h2 className="font-display font-semibold text-destructive">مهام متأخرة</h2>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status="danger">متأخر</StatusBadge>
                  <span className="text-sm font-semibold tabular-nums text-destructive">
                    {data.overdueTasks.length}
                  </span>
                </div>
              </div>
              {data.overdueTasks.length === 0 ? (
                <div className="mt-3">
                  <EmptyState
                    title="لا توجد مهام متأخرة"
                    description="جميع المهام تسير وفق الخطة الزمنية"
                    action={{ label: 'برنامج الأسبوع', href: '/program/week' }}
                  />
                </div>
              ) : (
                <ul className="mt-2 divide-y divide-destructive/20">
                  {data.overdueTasks.map((i) => (
                    <TaskRow key={i.id} item={i} />
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-xl border border-primary/30 bg-primary/5 p-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-semibold">مقابلات اليوم</h2>
                <span className="text-sm font-semibold tabular-nums text-muted-foreground">
                  {data.interviewsToday.length}
                </span>
              </div>
              {data.interviewsToday.length === 0 ? (
                <div className="mt-3">
                  <EmptyState
                    title="لا توجد مقابلات اليوم"
                    description="ابدأ بجدولة مقابلة جديدة"
                    action={{ label: 'جدولة مقابلة', href: '/casework/interviews' }}
                  />
                </div>
              ) : (
                <ul className="mt-2 divide-y divide-border">
                  {data.interviewsToday.map((i) => (
                    <li key={i.id}>
                      <Link
                        href={`/casework/interviews/${i.id}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-md p-2 text-sm hover:bg-muted/50"
                      >
                        <span>{i.formattedNumber ?? `مقابلة ${i.number}`}</span>
                        <span className="text-xs text-muted-foreground">
                          {INTERVIEW_STATUS_AR[i.status] ?? i.status}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>

        <div className="space-y-4">
          <section className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold">متابعات متوقفة</h2>
              <span className="text-sm font-semibold tabular-nums text-muted-foreground">
                {data.staleFollowUps.length}
              </span>
            </div>
            {data.staleFollowUps.length === 0 ? (
              <div className="mt-3">
                <EmptyState
                  title="لا توجد متابعات متوقفة"
                  description="جميع المتابعات تم تحديثها مؤخراً"
                  action={{ label: 'المتابعات الفردية', href: '/casework/follow-ups' }}
                />
              </div>
            ) : (
              <ul className="mt-2 divide-y divide-border">
                {data.staleFollowUps.map((f) => (
                  <li key={f.id}>
                    <Link
                      href={`/casework/follow-ups/${f.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md p-2 text-sm hover:bg-muted/50"
                    >
                      <span>
                        <span className="font-medium">{f.studentName}</span>
                        <span className="text-muted-foreground"> · {f.titleAr}</span>
                      </span>
                      <span className="text-xs text-muted-foreground">
                        آخر نشاط {f.lastActivityOn}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold">مهام هذا الأسبوع</h2>
              <span className="text-sm font-semibold tabular-nums text-muted-foreground">
                {data.tasksThisWeek.length}
              </span>
            </div>
            {data.tasksThisWeek.length === 0 ? (
              <div className="mt-3">
                <EmptyState
                  title="لا توجد مهام مبرمجة هذا الأسبوع"
                  description="يمكنك الاطلاع على برنامج السنة وإضافة مهام"
                  action={{ label: 'برنامج الأسبوع', href: '/program/week' }}
                />
              </div>
            ) : (
              <ul className="mt-2 divide-y divide-border">
                {data.tasksThisWeek.map((i) => (
                  <TaskRow key={i.id} item={i} />
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <section className="rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display font-semibold">اكتمال النقاط</h2>
          {data.gradeProgress ? (
            <Link href="/data/grades" className="text-sm underline hover:text-primary">
              {TERM_AR[data.gradeProgress.term] ?? data.gradeProgress.term}
              {data.gradeProgress.locked ? ' · معتمد ومقفل' : ''}
            </Link>
          ) : (
            <span className="text-sm text-muted-foreground">لا توجد فصول دراسية بعد</span>
          )}
        </div>
        {data.gradeProgress && (
          <div className="mt-3">
            <div
              className="h-3 w-full overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-label="اكتمال النقاط"
              aria-valuenow={data.gradeProgress.percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-emerald-600 transition-none"
                style={{ width: `${data.gradeProgress.percent}%` }}
              />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              <span className="tabular-nums">{data.gradeProgress.percent}%</span> مكتمل
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardContent />
    </Suspense>
  );
}
