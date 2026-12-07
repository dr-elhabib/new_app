'use client';

import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Info, Play } from 'lucide-react';
import type { ProgressiveReadinessCode, ReadinessItem } from '@oriachad/shared';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface ProgressiveReadinessProps {
  items: ReadinessItem<ProgressiveReadinessCode>[];
  blocked: boolean;
  busy: boolean;
  readOnly: boolean;
  hasDraft: boolean;
  isFinal: boolean;
  onGenerate: () => void;
}

export function ProgressiveReadiness({
  items,
  blocked,
  busy,
  readOnly,
  hasDraft,
  isFinal,
  onGenerate,
}: ProgressiveReadinessProps) {
  if (items.length === 0) return null;

  return (
    <section
      aria-label="جاهزية التوجيه التدريجي"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-bold text-slate-900">جاهزية المحطة</h2>
        {!readOnly && !isFinal && (
          <Button
            type="button"
            onClick={onGenerate}
            disabled={blocked || busy}
            className="h-9 gap-1.5 rounded-xl bg-[#1E293B] text-white hover:bg-[#0F172A] text-xs"
          >
            <Play className="size-3.5" aria-hidden="true" />
            <span>{hasDraft ? 'إعادة التوليد' : 'توليد'}</span>
          </Button>
        )}
      </div>

      <ul className="space-y-1.5">
        {items.map((item) => {
          const Icon =
            item.level === 'BLOCKING'
              ? AlertTriangle
              : item.level === 'WARNING'
                ? Info
                : CheckCircle2;
          return (
            <li
              key={item.code}
              className={cn(
                'flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs',
                item.level === 'BLOCKING' && 'border-rose-200 bg-rose-50 text-rose-800',
                item.level === 'WARNING' && 'border-amber-200 bg-amber-50 text-amber-800',
                item.level === 'OK' && 'border-emerald-200 bg-emerald-50 text-emerald-800',
              )}
            >
              <span className="inline-flex items-center gap-2">
                <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{item.messageAr}</span>
                {item.count !== undefined && (
                  <span className="font-bold tabular-nums">({item.count})</span>
                )}
              </span>
              {item.level !== 'OK' && item.fixHref && (
                <Link href={item.fixHref} className="underline font-semibold">
                  معالجة
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
