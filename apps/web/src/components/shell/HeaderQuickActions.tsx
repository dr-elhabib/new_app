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
        <DropdownMenuContent align="center" className="w-80 p-2 rounded-2xl border border-border bg-card/95 backdrop-blur-md shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150">
          <DropdownMenuLabel className="flex items-center justify-between text-xs font-semibold px-2 py-1.5">
            <span>مهام هذا الأسبوع</span>
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
              {tasks.length} مهام
            </span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator className="my-1" />
          {loading ? (
            <div className="p-4 text-center text-xs text-muted-foreground">جاري التحميل…</div>
          ) : tasks.length === 0 ? (
            <div className="p-4 text-center text-xs text-muted-foreground">
              لا توجد مهام مبرمجة هذا الأسبوع
            </div>
          ) : (
            <div className="max-h-64 overflow-y-auto divide-y divide-border/40 py-1">
              {tasks.map((task) => (
                <DropdownMenuItem key={task.id} asChild className="p-0">
                  <Link
                    href={`/program/tasks/${task.id}`}
                    className="flex flex-col gap-1 p-2 text-start hover:bg-muted/60 rounded-xl transition-colors"
                  >
                    <span className="text-xs font-medium text-foreground line-clamp-1">
                      {task.titleAr}
                    </span>
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>{task.plannedStart}</span>
                      <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium">
                        {task.status === 'DONE' ? 'منجز' : task.status === 'IN_PROGRESS' ? 'قيد التنفيذ' : 'للتنفيذ'}
                      </span>
                    </div>
                  </Link>
                </DropdownMenuItem>
              ))}
            </div>
          )}
          <DropdownMenuSeparator className="my-1" />
          <DropdownMenuItem asChild className="p-1">
            <Link
              href="/program/week"
              className="flex w-full items-center justify-center rounded-lg py-1.5 text-center text-xs font-semibold text-primary hover:bg-primary/10 transition-colors"
            >
              عرض جدول الأسبوع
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
