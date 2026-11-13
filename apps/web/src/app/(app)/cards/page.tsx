'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { TechnicalCardDetail, TechnicalCardRow } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { originBadge } from './origin-badge';

export default function AdviserCardsPage() {
  const router = useRouter();
  const [cards, setCards] = useState<TechnicalCardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    apiFetch<TechnicalCardRow[]>('/api/cards')
      .then(setCards)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'فشل تحميل البطاقات.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  const createOwn = async () => {
    const titleAr = prompt('عنوان البطاقة الجديدة:');
    if (!titleAr?.trim()) return;
    setCreating(true);
    try {
      const card = await apiFetch<TechnicalCardDetail>('/api/cards', {
        method: 'POST',
        body: JSON.stringify({ titleAr: titleAr.trim(), category: 'OTHER', steps: [] }),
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
      const card = await apiFetch<TechnicalCardDetail>(`/api/cards/${id}/clone`, { method: 'POST' });
      router.push(`/cards/${card.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل نسخ البطاقة.');
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold">البطاقات التقنية</h1>
          <p className="text-sm text-muted-foreground mt-1">
            نسخك من البطاقات المرجعية وبطاقاتك الخاصة لهذه السنة الدراسية ·{' '}
            <Link href="/program/year" className="underline">
              البرنامج السنوي
            </Link>
          </p>
        </div>
        <button
          type="button"
          onClick={createOwn}
          disabled={creating}
          className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
        >
          + بطاقة خاصة
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-md text-sm border bg-destructive/10 text-destructive border-destructive/20">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-muted-foreground text-sm">جاري تحميل البطاقات...</div>
      ) : cards.length === 0 ? (
        <div className="p-12 text-center text-sm text-muted-foreground border border-dashed rounded-md">
          لا توجد بطاقات بعد. تُنسخ البطاقات المرجعية تلقائيًا عند تفعيل حسابك أو عند نشرها.
        </div>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {cards.map((card) => {
            const badge = originBadge(card);
            return (
              <li key={card.id} className="p-4 border rounded-lg bg-card space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-2 py-0.5 rounded text-xs font-medium ${badge.className}`}>
                    {badge.label}
                  </span>
                  {card.updateAvailable && (
                    <span className="px-2 py-0.5 rounded text-xs font-medium bg-orange-100 text-orange-800">
                      تحديث متوفر
                    </span>
                  )}
                </div>
                <Link href={`/cards/${card.id}`} className="block font-semibold hover:underline">
                  {card.titleAr}
                </Link>
                <p className="text-xs text-muted-foreground">
                  {card.category} · {card.stepsCount} خطوات
                </p>
                <div className="flex gap-2 pt-1">
                  <Link
                    href={`/cards/${card.id}`}
                    className="px-3 py-1 border rounded text-xs hover:bg-muted"
                  >
                    فتح
                  </Link>
                  <button
                    type="button"
                    onClick={() => clone(card.id)}
                    className="px-3 py-1 border rounded text-xs hover:bg-muted"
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
  );
}
