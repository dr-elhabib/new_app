'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { TechnicalCardDetail, TechnicalCardOrigin, TechnicalCardRow } from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooEmptyState } from '@/components/odoo/inputs';
import { PromptDialog } from '@/components/ui/prompt-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { apiFetch } from '@/lib/api';
import { useUrlParam } from '@/lib/use-url-param';
import { originBadge } from './origin-badge';

function CardsContent() {
  const router = useRouter();
  const [cards, setCards] = useState<TechnicalCardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [_creating, setCreating] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [originFilter, setOriginFilter] = useState<'ALL' | TechnicalCardOrigin>('ALL');
  const [groupByOrigin, setGroupByOrigin] = useState(false);
  const [sortBy, setSortBy] = useState<string>('titleAr');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const [q, setQ] = useUrlParam('q');

  const load = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (originFilter !== 'ALL') params.set('origin', originFilter);
    if (q.trim()) params.set('q', q.trim());
    params.set('sortBy', groupByOrigin ? 'origin' : sortBy);
    params.set('sortOrder', sortOrder);
    const qs = params.toString() ? `?${params.toString()}` : '';

    apiFetch<TechnicalCardRow[]>(`/cards${qs}`)
      .then(setCards)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'فشل تحميل البطاقات.'))
      .finally(() => setLoading(false));
  }, [originFilter, q, groupByOrigin, sortBy, sortOrder]);

  useEffect(load, [load]);

  const handleCreateOwn = async (values: Record<string, string>) => {
    const titleAr = values.titleAr?.trim();
    if (!titleAr) return;
    setCreating(true);
    try {
      const card = await apiFetch<TechnicalCardDetail>('/cards', {
        method: 'POST',
        body: JSON.stringify({ titleAr, category: 'OTHER', steps: [] }),
      });
      router.push(`/casework/cards/${card.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل إنشاء البطاقة.');
    } finally {
      setCreating(false);
    }
  };

  const clone = async (id: number) => {
    try {
      const card = await apiFetch<TechnicalCardDetail>(`/cards/${id}/clone`, { method: 'POST' });
      router.push(`/casework/cards/${card.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل نسخ البطاقة.');
    }
  };

  const filteredCards = cards;

  return (
    <div className="space-y-4">
      <ControlPanel
        breadcrumbs={[
          { label: 'المتابعة والإرشاد', href: '/casework/cards' },
          { label: 'البطاقات التقنية' },
        ]}
        title="البطاقات التقنية"
        subtitle="دليل ومستودع البطاقات التقنية والنشاطات التربوية والإرشادية"
        searchPlaceholder="بحث بعنوان البطاقة أو الفئة…"
        searchQuery={q}
        onSearchChange={setQ}
        filterOptions={[
          { id: 'REFERENCE', label: 'بطاقات مرجعية رسمية', active: originFilter === 'REFERENCE' },
          { id: 'OWN', label: 'بطاقات خاصة بي', active: originFilter === 'OWN' },
          { id: 'CLONE', label: 'بطاقات منسوخة', active: originFilter === 'CLONE' },
        ]}
        onFilterToggle={(id) => {
          setOriginFilter((prev) => (prev === id ? 'ALL' : (id as TechnicalCardOrigin)));
        }}
        groupByOptions={[
          { id: 'origin', label: 'المصدر (رسمي / خاص)', active: groupByOrigin },
        ]}
        onGroupByToggle={(id) => {
          if (id === 'origin') setGroupByOrigin((prev) => !prev);
        }}
        activeFilters={
          originFilter !== 'ALL'
            ? [
                {
                  id: originFilter,
                  label:
                    originFilter === 'REFERENCE'
                      ? 'بطاقات مرجعية رسمية'
                      : originFilter === 'OWN'
                        ? 'بطاقات خاصة بي'
                        : 'بطاقات منسوخة',
                },
              ]
            : []
        }
        onFilterRemove={() => setOriginFilter('ALL')}
        primaryAction={{
          label: '+ بطاقة خاصة',
          onClick: () => setCreateOpen(true),
        }}
        secondaryActions={
          <Link
            href="/program/year"
            className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
          >
            البرنامج السنوي
          </Link>
        }
      />

      <PromptDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="عنوان البطاقة الجديدة"
        fields={[{ name: 'titleAr', label: 'العنوان', required: true }]}
        onSubmit={handleCreateOwn}
      />

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl text-sm border bg-destructive/10 text-destructive border-destructive/20"
        >
          {error}
        </div>
      )}

      <div aria-live="polite" aria-busy={loading ? 'true' : 'false'}>
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Skeleton className="h-36 w-full rounded-xl" />
            <Skeleton className="h-36 w-full rounded-xl" />
            <Skeleton className="h-36 w-full rounded-xl" />
          </div>
        ) : filteredCards.length === 0 ? (
          <OdooEmptyState
            title="لا توجد بطاقات بعد"
            description="تُنسخ البطاقات المرجعية تلقائيًا عند تفعيل حسابك أو عند نشرها."
            actionLabel="البرنامج السنوي"
            onAction={() => router.push('/program/year')}
          />
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCards.map((card) => {
              const badge = originBadge(card);
              return (
                <li
                  key={card.id}
                  className="p-4 border border-border rounded-xl bg-card space-y-3 shadow-2xs hover:border-primary/40 transition-colors"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${badge.className}`}>
                      {badge.label}
                    </span>
                    {card.timeType && (
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-medium border ${
                          card.timeType === 'PERMANENT'
                            ? 'bg-blue-500/10 text-blue-800 border-blue-500/20'
                            : card.timeType === 'ON_ORDER'
                              ? 'bg-purple-500/10 text-purple-800 border-purple-500/20'
                              : 'bg-amber-500/10 text-amber-800 border-amber-500/20'
                        }`}
                      >
                        {card.timeType === 'PERMANENT'
                          ? 'دائمة'
                          : card.timeType === 'ON_ORDER'
                            ? 'حسب الطلب'
                            : 'مؤقتة'}
                      </span>
                    )}
                    {card.updateAvailable && (
                      <span className="px-2 py-0.5 rounded text-xs font-medium bg-amber-500/10 text-amber-800 border border-amber-500/20">
                        تحديث متوفر
                      </span>
                    )}
                  </div>
                  <Link
                    href={`/casework/cards/${card.id}`}
                    className="block font-display font-semibold text-foreground hover:text-primary transition-colors"
                  >
                    {card.titleAr}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {card.category} · <span className="tabular-nums">{card.stepsCount}</span> خطوات
                  </p>
                  <div className="flex gap-2 pt-1">
                    <Link
                      href={`/casework/cards/${card.id}`}
                      className="inline-flex h-7 items-center justify-center rounded-md border border-input bg-background px-2.5 text-xs font-medium hover:bg-muted transition-colors"
                    >
                      فتح
                    </Link>
                    <button
                      type="button"
                      onClick={() => clone(card.id)}
                      className="inline-flex h-7 items-center justify-center rounded-md border border-input bg-background px-2.5 text-xs font-medium hover:bg-muted transition-colors"
                    >
                      نسخ
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function AdviserCardsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <CardsContent />
    </Suspense>
  );
}
