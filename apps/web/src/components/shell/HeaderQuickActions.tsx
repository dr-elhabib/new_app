'use client';

import { type ProgramItemView, type TodayView } from '@oriachad/shared';
import {
  CalendarCheck,
  CalendarDays,
  CreditCard,
  FileText,
  Layers,
  Sparkles,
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
import { apiFetch } from '@/lib/api';

export function HeaderQuickActions() {
  const [tasks, setTasks] = useState<ProgramItemView[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch<TodayView>('/dashboard/today')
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
    <div className="flex items-center gap-1" role="toolbar" aria-label="شريط الوصول السريع">
      {/* 1. البرنامج الأسبوعي */}
      <Button
        asChild
        variant="ghost"
        size="icon"
        className="size-9 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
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
            className="relative size-9 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="للإنجاز هذا الأسبوع"
            title="للإنجاز هذا الأسبوع"
          >
            <CalendarCheck className="size-4" aria-hidden="true" />
            {tasks.length > 0 && (
              <span className="absolute -top-1 -end-1 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground shadow-sm">
                {tasks.length}
              </span>
            )}
            <span className="sr-only">للإنجاز هذا الأسبوع</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-80 p-2">
          <DropdownMenuLabel className="flex items-center justify-between text-xs font-semibold">
            <span>مهام هذا الأسبوع</span>
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
              {tasks.length} مهام
            </span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {loading ? (
            <div className="p-3 text-center text-xs text-muted-foreground">جاري التحميل…</div>
          ) : tasks.length === 0 ? (
            <div className="p-3 text-center text-xs text-muted-foreground">
              لا توجد مهام مبرمجة هذا الأسبوع
            </div>
          ) : (
            <div className="max-h-60 overflow-y-auto divide-y divide-border">
              {tasks.map((task) => (
                <DropdownMenuItem key={task.id} asChild className="p-0">
                  <Link
                    href={`/program/tasks/${task.id}`}
                    className="flex flex-col gap-1 p-2 text-start hover:bg-muted/50 rounded-md transition-colors"
                  >
                    <span className="text-xs font-medium text-foreground line-clamp-1">
                      {task.titleAr}
                    </span>
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>{task.plannedStart}</span>
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px]">
                        {task.status === 'DONE' ? 'منجز' : task.status === 'IN_PROGRESS' ? 'قيد التنفيذ' : 'للتنفيذ'}
                      </span>
                    </div>
                  </Link>
                </DropdownMenuItem>
              ))}
            </div>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild className="p-1">
            <Link
              href="/program/week"
              className="flex w-full items-center justify-center rounded py-1 text-center text-xs font-medium text-primary hover:bg-primary/10 transition-colors"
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
            className="size-9 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="السجلات"
            title="السجلات"
          >
            <FileText className="size-4" aria-hidden="true" />
            <span className="sr-only">السجلات</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56 p-1">
          <DropdownMenuLabel className="text-xs font-semibold">
            السجلات الميدانية
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/journal" className="flex items-center gap-2 cursor-pointer">
              <FileText className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span>سجل النشاطات اليومية</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/casework/interviews" className="flex items-center gap-2 cursor-pointer">
              <Sparkles className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span>سجل المقابلات</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/casework/follow-ups" className="flex items-center gap-2 cursor-pointer">
              <Layers className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span>سجل المتابعات</span>
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* 4. مخرجات النشاط */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-9 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="مخرجات النشاط"
            title="مخرجات النشاط"
          >
            <CreditCard className="size-4" aria-hidden="true" />
            <span className="sr-only">مخرجات النشاط</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56 p-1">
          <DropdownMenuLabel className="text-xs font-semibold">
            مخرجات النشاط والبطاقات
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/analyses/cards/student" className="cursor-pointer">
              بطاقة التلميذ
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/analyses/cards/class" className="cursor-pointer">
              بطاقة القسم
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/analyses/cards/level" className="cursor-pointer">
              بطاقة المستوى
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/analyses/cards/subject" className="cursor-pointer">
              بطاقة المادة
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/analyses/cards/specialty" className="cursor-pointer">
              بطاقة الشعبة
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/analyses/cards/establishment" className="cursor-pointer">
              بطاقة المؤسسة
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/cards" className="font-medium text-primary cursor-pointer">
              كافة البطاقات التقنية
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
