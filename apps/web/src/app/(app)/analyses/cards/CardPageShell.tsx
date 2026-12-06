'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock, Printer } from 'lucide-react';
import type { AnalysisCardDataset, CardSnapshotResponse } from '@oriachad/shared';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { studioUrl } from '@/lib/studio-url';
import { analysesService } from '@/services/analyses.service';

export interface CardPageShellProps {
  title: string;
  scope: 'students' | 'classes' | 'levels' | 'subjects' | 'streams' | 'establishment';
  renderContent: (dataset: AnalysisCardDataset) => React.ReactNode;
}

export function CardPageShell({ title, scope, renderContent }: CardPageShellProps) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<CardSnapshotResponse | null>(null);
  const [summaryOnlyDataset, setSummaryOnlyDataset] = useState<AnalysisCardDataset | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = () => {
    setLoading(true);
    analysesService
      .cards()
      .then(async (res) => {
        setData(res);
        if (!res.dataset) {
          try {
            const summary = await analysesService.caseworkSummary();
            if (summary && typeof summary === 'object' && 'establishment' in summary) {
              setSummaryOnlyDataset(summary);
            }
          } catch {
            // Keep fallback empty state if summary endpoint is unavailable
          }
        } else {
          setSummaryOnlyDataset(null);
        }
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'تعذر تحميل بطاقات التحليل');
        setLoading(false);
      });
  };

  useEffect(() => {
    loadData();
  }, []);

  const formatComputedAt = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString('ar-DZ', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  const hasData = Boolean(data && data.computedAt && data.dataset);
  const activeDataset = data?.dataset ?? summaryOnlyDataset;
  const streamsEmpty =
    scope === 'streams' && Boolean(activeDataset) && Object.keys(activeDataset!.streams).length === 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <nav aria-label="التنقل" className="flex items-center gap-1.5 text-xs text-slate-500">
            <Link href="/analyses" className="hover:text-slate-800 hover:underline">
              مخرجات النشاط والبطاقات
            </Link>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-slate-800">{title}</span>
          </nav>
          {hasData && (
            <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <Clock aria-hidden="true" className="size-3.5" />
              <span>آخر حساب: {formatComputedAt(data!.computedAt!)}</span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <Button
            asChild
            className="h-9 gap-1.5 rounded-xl bg-[#1E293B] text-white hover:bg-[#0F172A] text-xs"
          >
            <Link
              href={studioUrl(
                'analysis-card',
                '/analyses/cards',
                title,
                `/analyses/cards/${scope}`,
              )}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Printer className="size-3.5" aria-hidden="true" />
              <span>طباعة البطاقة</span>
            </Link>
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4" aria-busy="true" aria-label="جاري التحميل">
          <Skeleton className="h-10 w-full max-w-sm" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : error ? (
        <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-6 text-center text-destructive">
          {error}
        </div>
      ) : !activeDataset ? (
        <div className="mx-auto my-8 max-w-xl space-y-4 rounded-xl border border-border bg-card p-8 text-center shadow-sm sm:p-12">
          <div className="text-4xl">📊</div>
          <h2 className="font-display text-lg font-bold text-foreground">
            لم يتم حساب بطاقات التحليل بعد
          </h2>
          <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
            انتقل إلى مركز التحاليل لمراجعة النتائج وحساب البطاقات لهذه السنة.
          </p>
          <div className="flex flex-col items-center justify-center gap-3 pt-2 sm:flex-row">
            <Link
              href="/analyses"
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-xs font-medium transition-colors hover:bg-muted sm:text-sm"
            >
              الانتقال إلى مركز التحاليل
            </Link>
          </div>
        </div>
      ) : streamsEmpty ? (
        <div className="mx-auto my-8 max-w-xl space-y-3 rounded-xl border border-border bg-card p-8 text-center shadow-sm sm:p-12">
          <div className="text-3xl">🎓</div>
          <h2 className="font-display text-base font-bold text-foreground">لا توجد شعب مسجلة</h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            بطاقة الشعب مخصصة لمؤسسات التعليم الثانوي فقط، ولا توجد شعب مسجلة لهذه المؤسسة.
          </p>
        </div>
      ) : (
        <div className="space-y-6">{renderContent(activeDataset)}</div>
      )}
    </div>
  );
}
