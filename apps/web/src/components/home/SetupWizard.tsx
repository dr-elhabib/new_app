'use client';

import type { SetupChecklist } from '@oriachad/shared';
import { ArrowLeft, CheckCircle2, Rocket, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const STEPS: Array<{
  key: keyof SetupChecklist;
  labelAr: string;
  descriptionAr: string;
  href: string;
}> = [
  {
    key: 'profile',
    labelAr: 'ملف المؤسسة',
    descriptionAr: 'إكمال بيانات المؤسسة ومعلومات الاتصال',
    href: '/establishment',
  },
  {
    key: 'staff',
    labelAr: 'الموظفون',
    descriptionAr: 'إضافة الطاقم الإداري والمدير',
    href: '/establishment',
  },
  {
    key: 'students',
    labelAr: 'التلاميذ',
    descriptionAr: 'استيراد أو تسجيل قائمة التلاميذ لتفعيل المتابعة والنقاط',
    href: '/data/students',
  },
  {
    key: 'classes',
    labelAr: 'تفاصيل الأقسام',
    descriptionAr: 'تحديد الأساتذة الرئيسيين وأوقات الاستراحة للأقسام',
    href: '/data/classes',
  },
  {
    key: 'professors',
    labelAr: 'الأساتذة',
    descriptionAr: 'تعيين الأساتذة للموسم الدراسي الحالي',
    href: '/data/professors',
  },
  {
    key: 'yearProgram',
    labelAr: 'برنامج السنة',
    descriptionAr: 'تهيئة الأنشطة والبرنامج السنوي للتوجيه',
    href: '/program/year',
  },
];

/** The setup checklist banner (2.20): hidden once all six steps are done or dismissed. */
export function SetupWizard({ setup }: { setup: SetupChecklist }) {
  const [dismissed, setDismissed] = useState(false);

  const done = STEPS.filter((s) => setup[s.key]).length;
  const next = STEPS.find((s) => !setup[s.key]);
  if (!next || dismissed) return null;

  const pct = Math.round((done / STEPS.length) * 100);

  return (
    <Card
      role="region"
      aria-label="معالج الانطلاق وتهيئة الموسم الدراسي"
      className="border-amber-200/90 bg-amber-50/70 p-4 text-amber-950 shadow-2xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 ring-1 ring-amber-200/80">
            <Rocket className="size-4" aria-hidden="true" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-sm font-bold text-slate-900">
                معالج الانطلاق وتهيئة الموسم الدراسي
              </h2>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 tabular-nums">
                أنجزت {done} من {STEPS.length}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              الخطوة التالية: <strong className="font-semibold text-slate-900">{next.labelAr}</strong>
              <span> — {next.descriptionAr}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            asChild
            size="sm"
            className="h-8 gap-1.5 rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700 shadow-2xs"
          >
            <Link href={next.href}>
              <span>متابعة: {next.labelAr}</span>
              <ArrowLeft className="size-3.5" aria-hidden="true" />
            </Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="إغلاق معالج الانطلاق"
            onClick={() => setDismissed(true)}
            className="size-8 rounded-lg text-slate-500 hover:bg-amber-100/80 hover:text-slate-800"
          >
            <X className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div
        className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-amber-200/60"
        role="progressbar"
        aria-label="تقدم تهيئة الموسم الدراسي"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full bg-emerald-500 transition-[width] duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {STEPS.map((s, idx) => {
          const isDone = setup[s.key];
          const isCurrent = s.key === next.key;
          return (
            <Link
              key={s.key}
              href={s.href}
              className={cn(
                'flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors',
                isDone &&
                  'border-emerald-200 bg-emerald-50/90 text-emerald-800 hover:bg-emerald-100/70',
                isCurrent &&
                  'border-amber-400 bg-amber-50 font-semibold text-amber-900 ring-1 ring-amber-300/60 hover:bg-amber-100/60',
                !isDone &&
                  !isCurrent &&
                  'border-border/80 bg-white/80 text-muted-foreground hover:bg-white hover:text-foreground',
              )}
            >
              {isDone ? (
                <CheckCircle2 className="size-4 shrink-0 text-emerald-600" aria-hidden="true" />
              ) : (
                <span
                  className={cn(
                    'flex size-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold tabular-nums',
                    isCurrent
                      ? 'bg-amber-600 text-white'
                      : 'bg-muted text-muted-foreground',
                  )}
                >
                  {idx + 1}
                </span>
              )}
              <span className="truncate">{s.labelAr}</span>
            </Link>
          );
        })}
      </div>
    </Card>
  );
}
