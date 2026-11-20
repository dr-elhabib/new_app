'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock, RefreshCw } from 'lucide-react';
import type { AnalysisCardDataset, CardSnapshotResponse } from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { Skeleton } from '@/components/ui/skeleton';
import { apiFetch } from '@/lib/api';
import { cn } from '@/lib/utils';

export interface CardPageShellProps {
  title: string;
  scope: 'students' | 'classes' | 'levels' | 'subjects' | 'specialties' | 'establishment';
  renderContent: (dataset: AnalysisCardDataset) => React.ReactNode;
}

export function CardPageShell({ title, scope, renderContent }: CardPageShellProps) {
  const [loading, setLoading] = useState(true);
  const [computing, setComputing] = useState(false);
  const [data, setData] = useState<CardSnapshotResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = () => {
    setLoading(true);
    apiFetch<CardSnapshotResponse>('/analyses/cards')
      .then((res) => {
        setData(res);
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

  const handleCompute = async () => {
    setComputing(true);
    setError(null);
    try {
      const res = await apiFetch<CardSnapshotResponse>('/analyses/cards/compute', {
        method: 'POST',
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حساب بطاقات التحليل');
    } finally {
      setComputing(false);
    }
  };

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
  const specialtiesEmpty =
    scope === 'specialties' && hasData && Object.keys(data!.dataset!.specialties).length === 0;

  return (
    <div className="space-y-5">
      <ControlPanel
        breadcrumbs={[{ label: 'مركز التوجيه', href: '/analyses' }, { label: title }]}
        className="bg-background/80"
      />

      {hasData && (
        <p className="flex items-center justify-end gap-1.5 text-xs text-muted-foreground">
          <Clock aria-hidden="true" className="size-3.5" />
          آخر حساب: {formatComputedAt(data!.computedAt!)}
        </p>
      )}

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
      ) : !hasData ? (
        <div className="mx-auto my-8 max-w-xl space-y-4 rounded-xl border border-border bg-card p-8 text-center shadow-sm sm:p-12">
          <div className="text-4xl">📊</div>
          <h2 className="font-display text-lg font-bold text-foreground">
            لم يتم حساب بطاقات التحليل بعد
          </h2>
          <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
            احسب البطاقات لعرض الإحصاءات والمعدلات لهذه السنة، أو انتقل إلى التحليل لمراجعة النتائج أولًا.
          </p>
          <div className="flex flex-col items-center justify-center gap-3 pt-2 sm:flex-row">
            <button
              type="button"
              onClick={handleCompute}
              disabled={computing}
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90 disabled:opacity-50 sm:text-sm"
            >
              <RefreshCw aria-hidden="true" className={cn('size-3.5', computing && 'animate-spin')} />
              {computing ? 'جاري حساب البطاقات…' : 'حساب بطاقات التحليل الآن'}
            </button>
            <Link
              href="/analyses/past-schooling"
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-xs font-medium transition-colors hover:bg-muted sm:text-sm"
            >
              الانتقال إلى التحليل
            </Link>
          </div>
        </div>
      ) : specialtiesEmpty ? (
        <div className="mx-auto my-8 max-w-xl space-y-3 rounded-xl border border-border bg-card p-8 text-center shadow-sm sm:p-12">
          <div className="text-3xl">🎓</div>
          <h2 className="font-display text-base font-bold text-foreground">لا توجد شعب مسجلة</h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            بطاقة الشعب مخصصة لمؤسسات التعليم الثانوي فقط، ولا توجد شعب مسجلة لهذه المؤسسة.
          </p>
        </div>
      ) : (
        <div className="space-y-6">{renderContent(data!.dataset!)}</div>
      )}
    </div>
  );
}
