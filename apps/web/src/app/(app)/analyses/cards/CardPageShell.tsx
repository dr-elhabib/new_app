'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import type { AnalysisCardDataset, CardSnapshotResponse } from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { renderParts } from '@/components/analyses/cards/part-renderers';
import { apiFetch } from '@/lib/api';

export interface CardPageShellProps {
  title: string;
  scope: 'students' | 'classes' | 'levels' | 'subjects' | 'specialties' | 'establishment';
  renderContent: (
    dataset: AnalysisCardDataset,
  ) => React.ReactNode;
}

export function CardPageShell({ title, scope, renderContent }: CardPageShellProps) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<CardSnapshotResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<CardSnapshotResponse>('/analyses/cards')
      .then((res) => {
        if (active) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'تعذر تحميل بطاقات التحليل');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const formatComputedAt = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleDateString('ar-DZ', {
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

  return (
    <div className="space-y-6">
      <ControlPanel
        breadcrumbs={[
          { label: 'مركز التوجيه', href: '/analyses' },
          { label: title },
        ]}
      />

      {loading ? (
        <div className="py-16 text-center text-muted-foreground text-sm">
          جاري تحميل بطاقة التحليل...
        </div>
      ) : error ? (
        <div className="p-6 rounded-xl border border-destructive/20 bg-destructive/10 text-destructive text-center">
          {error}
        </div>
      ) : !data || !data.computedAt || !data.dataset ? (
        <div className="p-8 sm:p-12 text-center rounded-xl border border-border bg-card shadow-sm space-y-4 max-w-xl mx-auto my-8">
          <div className="text-4xl">📊</div>
          <h2 className="font-display text-lg font-bold text-foreground">
            لم يتم حساب بطاقات التحليل بعد
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            يجب تشغيل التحليل وحفظ النتائج لعرض الإحصاءات والبطاقات المدرسية الخاصة بهذه السنة.
          </p>
          <div className="pt-2">
            <Link
              href="/analyses/past-schooling"
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-xs sm:text-sm font-medium text-primary-foreground shadow hover:bg-primary/90 transition-colors"
            >
              الانتقال إلى التحليل وحفظ النتائج
            </Link>
          </div>
        </div>
      ) : scope === 'specialties' && Object.keys(data.dataset.specialties).length === 0 ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground bg-muted/40 px-3 py-1.5 rounded-lg border border-border/40">
            <span>تاريخ الحساب: {formatComputedAt(data.computedAt)}</span>
          </div>
          <div className="p-8 sm:p-12 text-center rounded-xl border border-border bg-card shadow-sm space-y-3 max-w-xl mx-auto my-8">
            <div className="text-3xl">🎓</div>
            <h2 className="font-display text-base font-bold text-foreground">
              لا توجد شعب مسجلة
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              بطاقة الشعب مخصصة لمؤسسات التعليم الثانوي فقط، ولا توجد شعب مسجلة لهذه المؤسسة.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between text-xs text-muted-foreground bg-muted/40 px-3 py-1.5 rounded-lg border border-border/40">
            <span>تاريخ آخر حساب: {formatComputedAt(data.computedAt)}</span>
          </div>
          {renderContent(data.dataset)}
        </div>
      )}
    </div>
  );
}
