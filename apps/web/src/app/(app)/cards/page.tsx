'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { TechnicalCardDetail, TechnicalCardRow } from '@oriachad/shared';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterBar } from '@/components/ui/filter-bar';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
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
  const [creating, setCreating] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  // URL-driven search
  const [q, setQ] = useUrlParam('q');

  const load = useCallback(() => {
    setLoading(true);
    apiFetch<TechnicalCardRow[]>('/cards')
      .then(setCards)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'فشل تحميل البطاقات.'))
      .finally(() => setLoading(false));
  }, []);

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
      router.push(`/cards/${card.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل إنشاء البطاقة.');
    } finally {
      setCreating(false);
    }
  };

  const clone = async (id: number) => {
    try {
      const card = await apiFetch<TechnicalCardDetail>(`/cards/${id}/clone`, { method: 'POST' });
      router.push(`/cards/${card.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل نسخ البطاقة.');
    }
  };

  const filteredCards = cards.filter(
    (c) => !q.trim() || c.titleAr.toLowerCase().includes(q.trim().toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="البطاقات التقنية"
        description={
          <>
            نسخك من البطاقات المرجعية وبطاقاتك الخاصة لهذه السنة الدراسية ·{' '}
            <Link href="/program/year" className="underline hover:text-primary">
              البرنامج السنوي
            </Link>
          </>
        }
        actions={
          <Button type="button" onClick={() => setCreateOpen(true)} disabled={creating}>
            + بطاقة خاصة
          </Button>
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

      <FilterBar>
        <div className="flex-1 max-w-sm space-y-1">
          <Label htmlFor="card-search" className="text-xs font-medium">
            بحث في البطاقات
          </Label>
          <Input
            id="card-search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="بحث بعنوان البطاقة…"
            autoComplete="off"
          />
        </div>
      </FilterBar>

      <div aria-live="polite" aria-busy={loading ? 'true' : 'false'}>
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Skeleton className="h-36 w-full rounded-xl" />
            <Skeleton className="h-36 w-full rounded-xl" />
            <Skeleton className="h-36 w-full rounded-xl" />
          </div>
        ) : filteredCards.length === 0 ? (
          <EmptyState
            title="لا توجد بطاقات بعد"
            description="تُنسخ البطاقات المرجعية تلقائيًا عند تفعيل حسابك أو عند نشرها."
            action={{ label: 'البرنامج السنوي', href: '/program/year' }}
          />
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCards.map((card) => {
              const badge = originBadge(card);
              return (
                <li
                  key={card.id}
                  className="p-4 border border-border rounded-xl bg-card space-y-3 shadow-sm hover:border-primary/40 transition-colors"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${badge.className}`}>
                      {badge.label}
                    </span>
                    {card.updateAvailable && (
                      <span className="px-2 py-0.5 rounded text-xs font-medium bg-amber-500/10 text-amber-800 border border-amber-500/20">
                        تحديث متوفر
                      </span>
                    )}
                  </div>
                  <Link
                    href={`/cards/${card.id}`}
                    className="block font-display font-semibold text-foreground hover:text-primary transition-colors"
                  >
                    {card.titleAr}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {card.category} · <span className="tabular-nums">{card.stepsCount}</span> خطوات
                  </p>
                  <div className="flex gap-2 pt-1">
                    <Button asChild variant="outline" size="sm" className="h-7 text-xs">
                      <Link href={`/cards/${card.id}`}>فتح</Link>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => clone(card.id)}
                      className="h-7 text-xs"
                    >
                      نسخ
                    </Button>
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
