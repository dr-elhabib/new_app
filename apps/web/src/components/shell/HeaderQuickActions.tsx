'use client';

import { type ProgramItemView } from '@oriachad/shared';
import {
  BookOpen,
  Building2,
  CalendarCheck,
  CalendarDays,
  CreditCard,
  FileText,
  GraduationCap,
  Layers,
  Sparkles,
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
import { dashboardService } from '@/services/dashboard.service';

export function HeaderQuickActions() {
  const [tasks, setTasks] = useState<ProgramItemView[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    dashboardService
      .today()
      .then((data) => {
        if (active && data?.tasksThisWeek) {
          setTasks(data.tasksThisWeek);
        }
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
      className="flex items-center gap-1 rounded-xl bg-muted/30 p-1 border border-border/60 shadow-3xs"
      role="toolbar"
      aria-label="شريط الوصول السريع"
    >
      {/* 1. البرنامج الأسبوعي */}
      <Button
        asChild
        variant="ghost"
        size="icon"
        className="size-8 rounded-lg text-muted-foreground hover:bg-background hover:text-foreground hover:shadow-2xs transition-colors"
        aria-label="البرنامج الأسبوعي"
        title="البرنامج الأسبوعي"
      >
        <Link href="/program/week">
          <CalendarDays className="size-4" aria-hidden="true" />
          <span className="sr-only">البرنامج الأسبوعي</span>
        </Link>
      </Button>

      {/* 2. للإنجاز هذا الأسبوع */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="relative size-8 rounded-lg text-muted-foreground hover:bg-background hover:text-foreground hover:shadow-2xs transition-colors"
            aria-label="للإنجاز هذا الأسبوع"
            title="للإنجاز هذا الأسبوع"
          >
            <CalendarCheck className="size-4" aria-hidden="true" />
            {tasks.length > 0 && (
              <span className="absolute -top-1 -end-1 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground shadow-xs">
                {tasks.length}
              </span>
            )}
            <span className="sr-only">للإنجاز هذا الأسبوع</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="center" className="w-96 p-2 rounded-2xl border border-border bg-card/95 backdrop-blur-md shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150">
          <DropdownMenuLabel className="flex items-center justify-between text-xs font-semibold px-2.5 py-2">
            <span className="text-foreground">مهام هذا الأسبوع</span>
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary tabular-nums">
              {tasks.length === 1
                ? 'مهمة واحدة'
                : tasks.length === 2
                  ? 'مهمتان'
                  : `${tasks.length} ${tasks.length >= 3 && tasks.length <= 10 ? 'مهام' : 'مهمة'}`}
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
            <div className="max-h-72 overflow-y-auto space-y-1 py-1">
              {tasks.map((task) => {
                const statusBadge = task.overdue
                  ? { label: 'متأخرة', cls: 'bg-rose-50 text-rose-700 border-rose-200' }
                  : task.status === 'DONE'
                    ? { label: 'منجزة', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
                    : task.status === 'IN_PROGRESS'
                      ? { label: 'قيد التنفيذ', cls: 'bg-blue-50 text-blue-700 border-blue-200' }
                      : { label: 'للتنفيذ', cls: 'bg-slate-100 text-slate-700 border-slate-200' };
                const scheduleLabel =
                  task.runMonth && task.runWeek
                    ? `الشهر ${task.runMonth} · الأسبوع ${task.runWeek}`
                    : task.plannedStart;

                return (
                  <DropdownMenuItem key={task.id} asChild className="p-0 focus:bg-transparent">
                    <Link
                      href={`/program/tasks/${task.id}`}
                      className="flex w-full flex-col gap-2 rounded-xl border border-border/60 bg-background/70 p-2.5 text-start hover:border-primary/40 hover:bg-muted/50 transition-colors"
                    >
                      <span className="text-xs font-semibold text-foreground leading-relaxed line-clamp-2">
                        {task.titleAr}
                      </span>
                      <div className="flex w-full items-center justify-between gap-2 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <CalendarDays className="size-3 shrink-0" aria-hidden="true" />
                          <span>{scheduleLabel}</span>
                          {task.progress.total > 0 && (
                            <span className="text-[10px] text-muted-foreground/80">
                              · {task.progress.done}/{task.progress.total}
                            </span>
                          )}
                        </span>
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusBadge.cls}`}
                        >
                          {statusBadge.label}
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
              className="flex w-full items-center justify-center gap-1 rounded-xl py-2 text-center text-xs font-semibold text-primary hover:bg-primary/10 transition-colors"
            >
              <span>عرض جدول الأسبوع</span>
              <span aria-hidden="true">←</span>
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* 3. السجلات */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-8 rounded-lg text-muted-foreground hover:bg-background hover:text-foreground hover:shadow-2xs transition-colors"
            aria-label="السجلات"
            title="السجلات"
          >
            <FileText className="size-4" aria-hidden="true" />
            <span className="sr-only">السجلات</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="center" className="w-56 p-1.5 rounded-2xl border border-border bg-card/95 backdrop-blur-md shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150">
          <DropdownMenuLabel className="text-xs font-semibold px-2 py-1">
            السجلات الميدانية
          </DropdownMenuLabel>
          <DropdownMenuSeparator className="my-1" />
          <DropdownMenuItem asChild>
            <Link href="/planning/journal" className="flex items-center gap-2.5 cursor-pointer py-1.5 px-2 rounded-lg text-xs font-medium">
              <FileText className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span>سجل النشاطات اليومية</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/casework/interviews" className="flex items-center gap-2.5 cursor-pointer py-1.5 px-2 rounded-lg text-xs font-medium">
              <Sparkles className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span>سجل المقابلات</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/casework/follow-ups" className="flex items-center gap-2.5 cursor-pointer py-1.5 px-2 rounded-lg text-xs font-medium">
              <Layers className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span>سجل المتابعات</span>
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* 4. مخرجات النشاط والبطاقات */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-8 rounded-lg text-muted-foreground hover:bg-background hover:text-foreground hover:shadow-2xs transition-colors"
            aria-label="مخرجات النشاط والبطاقات"
            title="مخرجات النشاط والبطاقات"
          >
            <CreditCard className="size-4" aria-hidden="true" />
            <span className="sr-only">مخرجات النشاط والبطاقات</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="center" className="w-56 p-1.5 rounded-2xl border border-border bg-card/95 backdrop-blur-md shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150">
          <DropdownMenuLabel className="text-xs font-semibold px-2 py-1">
            مخرجات النشاط والبطاقات
          </DropdownMenuLabel>
          <DropdownMenuSeparator className="my-1" />
          <DropdownMenuItem asChild>
            <Link href="/analyses/cards/student" className="flex items-center gap-2.5 cursor-pointer py-1.5 px-2 rounded-lg text-xs font-medium">
              <User className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span>بطاقة التلميذ</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/analyses/cards/class" className="flex items-center gap-2.5 cursor-pointer py-1.5 px-2 rounded-lg text-xs font-medium">
              <Users className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span>بطاقة القسم</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/analyses/cards/level" className="flex items-center gap-2.5 cursor-pointer py-1.5 px-2 rounded-lg text-xs font-medium">
              <GraduationCap className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span>بطاقة المستوى</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/analyses/cards/subject" className="flex items-center gap-2.5 cursor-pointer py-1.5 px-2 rounded-lg text-xs font-medium">
              <BookOpen className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span>بطاقة المادة</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/analyses/cards/specialty" className="flex items-center gap-2.5 cursor-pointer py-1.5 px-2 rounded-lg text-xs font-medium">
              <Sparkles className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span>بطاقة الشعبة</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/analyses/cards/establishment" className="flex items-center gap-2.5 cursor-pointer py-1.5 px-2 rounded-lg text-xs font-medium">
              <Building2 className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span>بطاقة المؤسسة</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator className="my-1" />
          <DropdownMenuItem asChild>
            <Link href="/casework/cards" className="flex items-center gap-2.5 cursor-pointer py-1.5 px-2 rounded-lg text-xs font-semibold text-primary hover:bg-primary/10">
              <CreditCard className="size-3.5 text-primary" aria-hidden="true" />
              <span>كافة البطاقات التقنية</span>
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
