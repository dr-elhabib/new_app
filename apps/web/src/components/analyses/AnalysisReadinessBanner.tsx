'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ShieldAlert,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import type { ReadinessListItem } from '@/components/analyses/ReadinessList';
import { cn } from '@/lib/utils';

export function AnalysisReadinessBanner<C extends string>({
  items,
  problemAr,
  okAr,
}: {
  items: ReadonlyArray<ReadinessListItem<C>>;
  problemAr: Record<C, string>;
  okAr: Record<C, string>;
}) {
  const [expanded, setExpanded] = useState(false);

  const blocking = items.filter((i) => i.level === 'BLOCKING');
  const warnings = items.filter((i) => i.level === 'WARNING');
  const okItems = items.filter((i) => i.level === 'OK');
  const issues = [...blocking, ...warnings];
  const firstFix = issues.find((i) => i.fixHref);

  const tone =
    blocking.length > 0
      ? {
          wrap: 'border-rose-200/80 bg-rose-50/50',
          iconWrap: 'border-rose-200 bg-rose-100/80 text-rose-700',
          fixBtn: 'bg-rose-600 hover:bg-rose-700 text-white',
        }
      : warnings.length > 0
        ? {
            wrap: 'border-amber-200/80 bg-amber-50/40',
            iconWrap: 'border-amber-200 bg-amber-100/80 text-amber-700',
            fixBtn: 'bg-amber-600 hover:bg-amber-700 text-white',
          }
        : {
            wrap: 'border-emerald-200/80 bg-emerald-50/40',
            iconWrap: 'border-emerald-200 bg-emerald-100/80 text-emerald-700',
            fixBtn: 'bg-emerald-600 hover:bg-emerald-700 text-white',
          };

  return (
    <section
      aria-labelledby="readiness-title"
      className={cn('rounded-2xl border p-3.5 shadow-2xs transition-colors', tone.wrap)}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span
            className={cn(
              'inline-flex size-8 shrink-0 items-center justify-center rounded-xl border',
              tone.iconWrap,
            )}
          >
            {issues.length > 0 ? (
              <ShieldAlert className="size-4" aria-hidden="true" />
            ) : (
              <ShieldCheck className="size-4" aria-hidden="true" />
            )}
          </span>

          <h2 id="readiness-title" className="text-sm font-bold text-slate-900">
            جاهزية البيانات
          </h2>

          {warnings.length > 0 && (
            <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-100/70 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
              {warnings.length} تنبيهات
            </span>
          )}
          {blocking.length > 0 && (
            <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-100/80 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800">
              {blocking.length} عوائق
            </span>
          )}
          {okItems.length > 0 && (
            <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
              {okItems.length} فحوصات مكتملة
            </span>
          )}

          {issues.length > 0 && (
            <span className="text-xs text-slate-600">
              {issues.map((item, idx) => (
                <span key={item.code}>
                  {idx > 0 && ' • '}
                  {problemAr[item.code]}
                  {item.count !== undefined && ` (${item.count})`}
                </span>
              ))}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {firstFix?.fixHref && (
            <Link
              href={firstFix.fixHref}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold shadow-2xs transition-colors',
                tone.fixBtn,
              )}
            >
              <Wrench className="size-3.5" aria-hidden="true" />
              <span>إصلاح</span>
            </Link>
          )}
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex h-8 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <span>{expanded ? 'إخفاء التفاصيل' : 'عرض التفاصيل'}</span>
            {expanded ? (
              <ChevronUp className="size-3.5 text-slate-500" aria-hidden="true" />
            ) : (
              <ChevronDown className="size-3.5 text-slate-500" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-3 grid gap-4 border-t border-slate-200/70 pt-3 lg:grid-cols-2">
          {issues.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
                <ShieldAlert className="size-3.5" aria-hidden="true" />
                <span>تنبيهات تؤثر على دقة التحليل ({issues.length})</span>
              </div>
              <div className="space-y-1.5">
                {issues.map((item) => (
                  <div
                    key={item.code}
                    className={cn(
                      'rounded-xl border bg-white/90 px-3 py-2 text-xs',
                      item.level === 'BLOCKING'
                        ? 'border-rose-200 text-rose-800'
                        : 'border-amber-200/80 text-slate-800',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">
                        {problemAr[item.code]}
                        {item.count !== undefined && ` (${item.count})`}
                      </span>
                      {item.fixHref && (
                        <Link
                          href={item.fixHref}
                          className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-slate-900 hover:underline shrink-0"
                        >
                          <span>إصلاح</span>
                          <ArrowLeft className="size-3" aria-hidden="true" />
                        </Link>
                      )}
                    </div>
                    {item.detailAr && item.detailAr.length > 0 && (
                      <ul className="mt-1 ms-4 text-[11px] text-slate-600 list-disc">
                        {item.detailAr.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {okItems.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                <span>فحوصات مكتملة وجاهزة ({okItems.length})</span>
              </div>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {okItems.map((item) => (
                  <div
                    key={item.code}
                    className="flex items-center gap-1.5 rounded-xl border border-emerald-200/80 bg-white/90 px-3 py-2 text-xs font-medium text-emerald-800"
                  >
                    <span aria-hidden="true">✓</span>
                    <span>{okAr[item.code]}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
