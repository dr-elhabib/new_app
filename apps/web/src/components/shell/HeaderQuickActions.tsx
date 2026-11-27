'use client';

import { type ProgramItemView } from '@oriachad/shared';
import {
  ArrowLeft,
  BookOpen,
  Building2,
  CalendarCheck,
  CalendarDays,
  Check,
  ChevronLeft,
  CreditCard,
  FileText,
  FolderOpen,
  GitBranch,
  GraduationCap,
  ListChecks,
  MessageSquare,
  NotebookPen,
  User,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatDayAr } from '@/lib/dashboard-format';
import { cn } from '@/lib/utils';
import { dashboardService } from '@/services/dashboard.service';

const REGISTER_ITEMS = [
  {
    href: '/planning/journal',
    title: 'سجل النشاطات اليومية',
    subtitle: 'تدوين المهام والأعمال الميدانية اليومية',
    icon: NotebookPen,
    iconBoxClass: 'bg-slate-100 text-slate-700',
  },
  {
    href: '/casework/interviews',
    title: 'سجل المقابلات',
    subtitle: 'أرشيف المقابلات الفردية والجماعية المنجزة',
    icon: MessageSquare,
    iconBoxClass: 'bg-emerald-50 text-emerald-600',
  },
  {
    href: '/casework/follow-ups',
    title: 'سجل المتابعات',
    subtitle: 'ملفات المرافقة التربوية والنفسية المفتوحة',
    icon: ListChecks,
    iconBoxClass: 'bg-violet-50 text-violet-600',
  },
] as const;

const OUTPUT_CARD_ITEMS = [
  {
    href: '/analyses/cards/student',
    title: 'بطاقة التلميذ',
    subtitle: 'المسار والتوجيه الفردي',
    icon: User,
    iconBoxClass: 'bg-slate-100 text-slate-700',
  },
  {
    href: '/analyses/cards/class',
    title: 'بطاقة القسم',
    subtitle: 'تحليل نتائج الفوج',
    icon: Users,
    iconBoxClass: 'bg-sky-50 text-sky-600',
  },
  {
    href: '/analyses/cards/level',
    title: 'بطاقة المستوى',
    subtitle: 'مقارنة الأقسام والمعدلات',
    icon: GraduationCap,
    iconBoxClass: 'bg-indigo-50 text-indigo-600',
  },
  {
    href: '/analyses/cards/subject',
    title: 'بطاقة المادة',
    subtitle: 'مؤشرات التحصيل للمادة',
    icon: BookOpen,
    iconBoxClass: 'bg-emerald-50 text-emerald-600',
  },
  {
    href: '/analyses/cards/specialty',
    title: 'بطاقة الشعبة',
    subtitle: 'توزيع الشعب والتخصصات',
    icon: GitBranch,
    iconBoxClass: 'bg-violet-50 text-violet-600',
  },
  {
    href: '/analyses/cards/establishment',
    title: 'بطاقة المؤسسة',
    subtitle: 'المؤشرات العامة والشاملة',
    icon: Building2,
    iconBoxClass: 'bg-amber-50 text-amber-600',
  },
] as const;

function taskCountLabel(count: number): string {
  if (count === 1) return 'مهمة واحدة';
  if (count === 2) return 'مهمتان';
  return `${count} ${count >= 3 && count <= 10 ? 'مهام' : 'مهمة'}`;
}

export function HeaderQuickActions() {
  const [tasks, setTasks] = useState<ProgramItemView[]>([]);
  const [today, setToday] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    dashboardService
      .today()
      .then((data) => {
        if (!active) return;
        if (data?.tasksThisWeek) setTasks(data.tasksThisWeek);
        if (data?.today) setToday(data.today);
      })
      .catch(() => {
        // Fallback / ignore background fetch errors
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div
      className="flex items-center gap-1 rounded-xl border border-border/60 bg-muted/30 p-1 shadow-3xs"
      role="toolbar"
      aria-label="شريط الوصول السريع"
    >
      {/* 1. البرنامج الأسبوعي */}
      <Button
        asChild
        variant="ghost"
        size="icon"
        className="size-8 rounded-lg text-muted-foreground transition-colors hover:bg-background hover:text-foreground hover:shadow-2xs"
        aria-label="البرنامج الأسبوعي"
        title="البرنامج الأسبوعي"
      >
        <Link href="/program/week">
          <CalendarDays className="size-4" aria-hidden="true" />
          <span className="sr-only">البرنامج الأسبوعي</span>
        </Link>
      </Button>

      {/* 2. للإنجاز هذا الأسبوع */}
      <DropdownMenu dir="rtl">
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="relative size-8 rounded-lg text-muted-foreground transition-colors hover:bg-background hover:text-foreground hover:shadow-2xs"
            aria-label="للإنجاز هذا الأسبوع"
            title="للإنجاز هذا الأسبوع"
          >
            <CalendarCheck className="size-4" aria-hidden="true" />
            {tasks.length > 0 && (
              <span className="absolute -end-1 -top-1 flex size-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white shadow-xs tabular-nums">
                {tasks.length}
              </span>
            )}
            <span className="sr-only">للإنجاز هذا الأسبوع</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="center"
          className="w-96 rounded-2xl border border-border bg-card/95 p-2 shadow-2xl backdrop-blur-md animate-in fade-in-0 zoom-in-95 duration-150"
        >
          <DropdownMenuLabel className="flex items-center justify-between gap-2 px-2 py-2">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <CalendarDays className="size-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-bold text-foreground">مهام هذا الأسبوع</p>
                {today && (
                  <p className="text-[11px] font-normal text-muted-foreground">
                    {formatDayAr(today)}
                  </p>
                )}
              </div>
            </div>
            <span className="rounded-full border border-border bg-muted/40 px-2.5 py-0.5 text-[11px] font-semibold text-foreground tabular-nums">
              {taskCountLabel(tasks.length)}
            </span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator className="my-1" />
          {loading ? (
            <div className="p-6 text-center text-xs text-muted-foreground">جاري التحميل…</div>
          ) : tasks.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground">
              لا توجد مهام مبرمجة هذا الأسبوع
            </div>
          ) : (
            <div className="max-h-72 space-y-2 overflow-y-auto py-1">
              {tasks.map((task) => {
                const statusBadge = task.overdue
                  ? { label: 'متأخرة', cls: 'border-rose-200 bg-rose-50 text-rose-600' }
                  : task.status === 'DONE'
                    ? { label: 'منجزة', cls: 'border-emerald-200 bg-emerald-50 text-emerald-700' }
                    : task.status === 'IN_PROGRESS'
                      ? { label: 'قيد التنفيذ', cls: 'border-blue-200 bg-blue-50 text-blue-700' }
                      : { label: 'للتنفيذ', cls: 'border-slate-200 bg-slate-100 text-slate-700' };
                const scheduleLabel =
                  task.runMonth && task.runWeek
                    ? `الشهر ${task.runMonth} • الأسبوع ${task.runWeek}`
                    : task.plannedStart;
                const pct =
                  task.progress.total > 0
                    ? Math.round((task.progress.done / task.progress.total) * 100)
                    : 0;

                return (
                  <DropdownMenuItem key={task.id} asChild className="p-0 focus:bg-transparent">
                    <Link
                      href={`/program/tasks/${task.id}`}
                      className={cn(
                        'flex w-full flex-col gap-2.5 rounded-xl border border-border/70 border-s-4 bg-background/80 p-3 text-start transition-colors hover:bg-muted/40',
                        task.overdue
                          ? 'border-s-rose-500'
                          : task.status === 'DONE'
                            ? 'border-s-emerald-500'
                            : 'border-s-primary',
                      )}
                    >
                      <div className="flex w-full items-start justify-between gap-2">
                        <span className="line-clamp-2 text-xs font-bold leading-relaxed text-foreground">
                          {task.titleAr}
                        </span>
                        <span
                          className={cn(
                            'shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                            statusBadge.cls,
                          )}
                        >
                          {statusBadge.label}
                        </span>
                      </div>

                      <div className="flex w-full items-center justify-between gap-2 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <CalendarDays className="size-3 shrink-0" aria-hidden="true" />
                          <span>{scheduleLabel}</span>
                        </span>
                        {task.progress.total > 0 && (
                          <span className="font-semibold text-foreground tabular-nums">
                            {task.progress.done} من {task.progress.total} خطوات
                          </span>
                        )}
                      </div>

                      {task.progress.total > 0 && (
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className={cn(
                              'h-full rounded-full transition-[width] duration-300',
                              pct === 100 ? 'bg-emerald-600' : 'bg-primary',
                            )}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      )}

                      <div className="flex w-full items-center justify-between gap-2 pt-0.5">
                        <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-semibold text-foreground">
                          <Check className="size-3" aria-hidden="true" />
                          <span>
                            {task.progress.total > 0 && task.progress.done < task.progress.total
                              ? 'إنجاز الخطوة التالية'
                              : 'فتح المهمة'}
                          </span>
                        </span>
                        <span className="text-[11px] font-medium text-muted-foreground">
                          التفاصيل
                        </span>
                      </div>
                    </Link>
                  </DropdownMenuItem>
                );
              })}
            </div>
          )}
          <DropdownMenuSeparator className="my-1" />
          <DropdownMenuItem asChild className="p-1">
            <Link
              href="/program/week"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-center text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
            >
              <span>عرض جدول الأسبوع</span>
              <ArrowLeft className="size-3.5" aria-hidden="true" />
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* 3. السجلات */}
      <DropdownMenu dir="rtl">
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-8 rounded-lg text-muted-foreground transition-colors hover:bg-background hover:text-foreground hover:shadow-2xs"
            aria-label="السجلات"
            title="السجلات"
          >
            <FileText className="size-4" aria-hidden="true" />
            <span className="sr-only">السجلات</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="center"
          className="w-80 rounded-2xl border border-border bg-card/95 p-2 shadow-2xl backdrop-blur-md animate-in fade-in-0 zoom-in-95 duration-150"
        >
          <DropdownMenuLabel className="flex items-center gap-2.5 px-2 py-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <FolderOpen className="size-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-bold text-foreground">السجلات الميدانية</p>
              <p className="text-[11px] font-normal text-muted-foreground">
                توثيق النشاط اليومي والمقابلات والمتابعات
              </p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator className="my-1" />
          <div className="space-y-1 py-1">
            {REGISTER_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <DropdownMenuItem key={item.href} asChild className="p-0 focus:bg-transparent">
                  <Link
                    href={item.href}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2.5 transition-colors hover:bg-muted/60"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          'flex size-9 shrink-0 items-center justify-center rounded-xl',
                          item.iconBoxClass,
                        )}
                      >
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <div className="text-start">
                        <p className="text-xs font-bold text-foreground">{item.title}</p>
                        <p className="text-[11px] text-muted-foreground">{item.subtitle}</p>
                      </div>
                    </div>
                    <ChevronLeft className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </DropdownMenuItem>
              );
            })}
          </div>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* 4. مخرجات النشاط والبطاقات */}
      <DropdownMenu dir="rtl">
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-8 rounded-lg text-muted-foreground transition-colors hover:bg-background hover:text-foreground hover:shadow-2xs"
            aria-label="مخرجات النشاط والبطاقات"
            title="مخرجات النشاط والبطاقات"
          >
            <CreditCard className="size-4" aria-hidden="true" />
            <span className="sr-only">مخرجات النشاط والبطاقات</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="center"
          className="w-[420px] max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-card/95 p-2.5 shadow-2xl backdrop-blur-md animate-in fade-in-0 zoom-in-95 duration-150"
        >
          <DropdownMenuLabel className="flex items-center justify-between gap-2 px-1.5 py-1.5">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <CreditCard className="size-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-bold text-foreground">مخرجات النشاط والبطاقات</p>
                <p className="text-[11px] font-normal text-muted-foreground">
                  الوصول السريع للبطاقات التقنية والإحصائية
                </p>
              </div>
            </div>
            <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
              {OUTPUT_CARD_ITEMS.length} بطاقات
            </span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator className="my-1.5" />
          <div className="grid grid-cols-1 gap-2 py-1 sm:grid-cols-2">
            {OUTPUT_CARD_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <DropdownMenuItem key={item.href} asChild className="p-0 focus:bg-transparent">
                  <Link
                    href={item.href}
                    className="flex items-center gap-2.5 rounded-xl border border-border/70 bg-background/70 p-2.5 text-start transition-colors hover:border-border hover:bg-muted/50"
                  >
                    <span
                      className={cn(
                        'flex size-9 shrink-0 items-center justify-center rounded-xl',
                        item.iconBoxClass,
                      )}
                    >
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-foreground">{item.title}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{item.subtitle}</p>
                    </div>
                  </Link>
                </DropdownMenuItem>
              );
            })}
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
