'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, ShieldCheck } from 'lucide-react';
import {
  PRE_ORIENTATION_READINESS_AR,
  type PreOrientationReadinessCode,
  type PreOrientationReadinessItem,
} from '@oriachad/shared';
import { cn } from '@/lib/utils';

/** Wording when a readiness check passes. */
const READY_AR: Record<PreOrientationReadinessCode, string> = {
  NO_ENROLLMENTS: 'تلاميذ مستويات التوجيه مسجلون',
  MISSING_PROFILES: 'لكل شعبة ملمح مضبوط',
  MISSING_SETTINGS: 'إعدادات القبول والمقاعد مكتملة',
  NO_STATION_GRADES: 'علامات المحطة مستوردة',
  INCOMPLETE_CLASSES: 'علامات كل الأقسام مكتملة',
  MISSING_WISHES: 'رغبات كل التلاميذ مسجلة',
  INCOMPLETE_STUDENTS: 'بيانات كل التلاميذ مكتملة',
  ZERO_SEAT_STREAMS: 'لكل شعبة مقاعد متاحة',
  UNOFFERED_WISHES: 'كل الرغبات نحو شعب بمقاعد',
  NO_RULES: 'شروط التشخيص محددة',
};

/** What generating a station needs; a BLOCKING item disables «توليد». */
export function PreOrientationReadiness({ items }: { items: PreOrientationReadinessItem[] }) {
  const [expanded, setExpanded] = useState(false);

  if (items.length === 0) return null;

  const problemAr = { ...PRE_ORIENTATION_READINESS_AR };
  const wishes = items.find((i) => i.code === 'MISSING_WISHES' && i.level !== 'OK');
  if (wishes) problemAr.MISSING_WISHES = wishes.messageAr;

  const issues = items.filter((i) => i.level !== 'OK');
  const okCount = items.length - issues.length;
  const hasBlocking = issues.some((i) => i.level === 'BLOCKING');
  const allOk = issues.length === 0;

  return (
    <section
      aria-labelledby="readiness-title"
      className={cn(
        'rounded-2xl border transition-colors',
        allOk
          ? 'border-emerald-200/80 bg-emerald-50/40'
          : hasBlocking
            ? 'border-rose-200 bg-rose-50/40'
            : 'border-amber-200 bg-amber-50/40',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={cn(
              'inline-flex size-7 items-center justify-center rounded-xl',
              allOk
                ? 'bg-emerald-100 text-emerald-700'
                : hasBlocking
                  ? 'bg-rose-100 text-rose-700'
                  : 'bg-amber-100 text-amber-700',
            )}
          >
            {allOk ? (
              <ShieldCheck className="size-4" aria-hidden="true" />
            ) : (
              <AlertTriangle className="size-4" aria-hidden="true" />
            )}
          </span>

          <h2 id="readiness-title" className="text-xs font-bold text-slate-900">
            جاهزية البيانات
          </h2>

          <span
            className={cn(
              'rounded-lg px-2 py-0.5 text-[11px] font-bold',
              allOk
                ? 'bg-emerald-100 text-emerald-800'
                : hasBlocking
                  ? 'bg-rose-100 text-rose-800'
                  : 'bg-amber-100 text-amber-800',
            )}
          >
            {allOk ? 'جاهز 100%' : `${issues.length} تنبيهات`}
          </span>

          <span className="rounded-lg border border-emerald-200/80 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
            {okCount} فحوصات مكتملة
          </span>

          {!allOk && (
            <span className="text-xs text-slate-600">
              {issues.map((i) => `${problemAr[i.code]}${i.count !== undefined ? ` (${i.count})` : ''}`).join(' • ')}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
        >
          <span>{expanded ? 'إخفاء التفاصيل' : 'عرض التفاصيل'}</span>
          {expanded ? (
            <ChevronUp className="size-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="size-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {expanded && (
        <ul className="space-y-1.5 border-t border-slate-200/60 bg-white/80 px-4 py-3 text-xs">
          {items.map((i) => (
            <li
              key={i.code}
              className={cn(
                i.level === 'OK'
                  ? 'text-emerald-700'
                  : i.level === 'WARNING'
                    ? 'text-amber-800'
                    : 'text-rose-700',
              )}
            >
              <div className="flex items-center gap-2">
                {i.level === 'OK' ? (
                  <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className="font-medium">
                  {i.level === 'OK' ? READY_AR[i.code] : problemAr[i.code]}
                  {i.count !== undefined && i.level !== 'OK' && ` (${i.count})`}
                </span>
                {i.fixHref && i.level !== 'OK' && (
                  <Link href={i.fixHref} className="font-semibold underline hover:opacity-80">
                    إصلاح
                  </Link>
                )}
              </div>
              {i.level !== 'OK' && i.detailAr && i.detailAr.length > 0 && (
                <ul className="ms-6 mt-1 list-disc space-y-0.5 text-[11px] text-slate-600">
                  {i.detailAr.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
