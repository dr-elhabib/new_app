'use client';

import { Check, UserRound, X } from 'lucide-react';
import type { AdviserSupportDto } from '@oriachad/shared';
import { Skeleton } from '@/components/ui/skeleton';
import { OdooEmptyState } from '@/components/odoo/inputs';

export interface DiagnosisSuggestionsTabProps {
  suggestions: AdviserSupportDto[];
  loading: boolean;
  acceptingId: number | null;
  onAccept: (id: number) => void;
  onDecline: (id: number) => void;
}

/**
 * Review queue for adviser-suggested supports awaiting admin approval.
 */
export function DiagnosisSuggestionsTab({
  suggestions,
  loading,
  acceptingId,
  onAccept,
  onDecline,
}: DiagnosisSuggestionsTabProps) {
  if (loading) {
    return (
      <div className="space-y-3 pt-1">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (suggestions.length === 0) {
    return (
      <div className="pt-1">
        <OdooEmptyState
          title="لا توجد مقترحات معلقة حالياً."
          description="عندما يقدم مستشارو التوجيه أساليب دعم وتدخلات جديدة، ستظهر هنا لمراجعتها واعتمادها."
        />
      </div>
    );
  }

  return (
    <div className="space-y-3 pt-1">
      {suggestions.map((sug) => {
        const isAccepting = acceptingId === sug.id;
        return (
          <article
            key={sug.id}
            className="p-5 border border-border rounded-xl bg-card space-y-3 shadow-2xs hover:border-primary/30 transition-colors"
          >
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 font-medium">
                    مقترح معلق
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <UserRound className="size-3.5" aria-hidden="true" />
                    مستشار #{sug.adviserId}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    تاريخ الاقتراح:{' '}
                    {sug.suggestedAt
                      ? new Date(sug.suggestedAt).toLocaleDateString('ar-DZ')
                      : '—'}
                  </span>
                </div>
                <h3 className="text-base font-bold text-foreground">
                  {sug.titleAr}
                </h3>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isAccepting}
                  onClick={() => onAccept(sug.id)}
                  className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <Check className="size-3.5" aria-hidden="true" />
                  {isAccepting ? 'جاري الاعتماد…' : 'قبول وإدراج في الدليل'}
                </button>
                <button
                  type="button"
                  disabled={isAccepting}
                  onClick={() => onDecline(sug.id)}
                  className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-input bg-card px-3 text-xs font-medium text-destructive hover:bg-destructive/10 disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <X className="size-3.5" aria-hidden="true" />
                  رفض المقترح
                </button>
              </div>
            </div>

            {sug.bodyAr && (
              <p className="text-xs text-muted-foreground leading-relaxed bg-muted/40 p-3 rounded-lg border border-border">
                {sug.bodyAr}
              </p>
            )}
          </article>
        );
      })}
    </div>
  );
}
