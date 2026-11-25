'use client';

import { useEffect, useMemo, useState } from 'react';
import type { TaskStatus, TechnicalCardRow } from '@oriachad/shared';
import { technicalCardsService } from '@/services/technical-cards.service';
import { STATUS_LABELS } from './year-program-helpers';

export interface BuildProgramModalProps {
  open: boolean;
  onClose: () => void;
  existingStatusByCardId: Map<number, TaskStatus>;
  onBuild: (cardIds: number[], removeCardIds: number[]) => Promise<boolean>;
}

export function BuildProgramModal({
  open,
  onClose,
  existingStatusByCardId,
  onBuild,
}: BuildProgramModalProps) {
  const [cards, setCards] = useState<TechnicalCardRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setSearch('');
    setError(null);
    setSelectedIds(new Set(existingStatusByCardId.keys()));
    setLoading(true);
    technicalCardsService
      .list()
      .then((rows) => {
        if (!cancelled) setCards(Array.isArray(rows) ? rows : []);
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'تعذّر تحميل البطاقات التقنية.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, existingStatusByCardId]);

  const editableIds = useMemo(
    () =>
      cards
        .filter((c) => existingStatusByCardId.get(c.id) !== 'DONE')
        .map((c) => c.id),
    [cards, existingStatusByCardId],
  );

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return cards;
    return cards.filter(
      (c) => c.titleAr.toLowerCase().includes(q) || c.category.toLowerCase().includes(q),
    );
  }, [cards, search]);

  const { toAdd, toRemove } = useMemo(() => {
    const add: number[] = [];
    const remove: number[] = [];
    for (const id of selectedIds) {
      if (!existingStatusByCardId.has(id)) add.push(id);
    }
    for (const [id, st] of existingStatusByCardId) {
      if (st !== 'DONE' && !selectedIds.has(id)) remove.push(id);
    }
    return { toAdd: add, toRemove: remove };
  }, [selectedIds, existingStatusByCardId]);

  if (!open) return null;

  const toggleCard = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllEditable = () => {
    const next = new Set(selectedIds);
    for (const id of editableIds) next.add(id);
    setSelectedIds(next);
  };

  const clearEditable = () => {
    const next = new Set<number>();
    for (const [id, st] of existingStatusByCardId) {
      if (st === 'DONE') next.add(id);
    }
    setSelectedIds(next);
  };

  const hasChanges = toAdd.length > 0 || toRemove.length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasChanges) {
      onClose();
      return;
    }
    setSaving(true);
    const ok = await onBuild(toAdd, toRemove);
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="build-program-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <div className="w-full max-w-xl rounded-xl border border-border bg-card p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 id="build-program-modal-title" className="text-sm font-bold text-foreground">
              إدارة بطاقات البرنامج السنوي
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              حدّد البطاقات لإضافتها أو أزل التحديد عن البطاقات المبرمجة لإلغائها من البرنامج.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="text-muted-foreground hover:text-foreground text-base font-bold px-1"
          >
            ×
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بالعنوان أو الفئة…"
            aria-label="بحث في البطاقات"
            className="h-9 flex-1 min-w-[200px] rounded-md border border-input bg-background px-3 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={selectAllEditable}
              disabled={editableIds.length === 0}
              className="rounded-md border border-input bg-background px-2.5 py-1.5 font-medium hover:bg-muted transition-colors disabled:opacity-40"
            >
              تحديد الكل ({editableIds.length})
            </button>
            <button
              type="button"
              onClick={clearEditable}
              disabled={editableIds.length === 0}
              className="rounded-md border border-input bg-background px-2.5 py-1.5 font-medium hover:bg-muted transition-colors disabled:opacity-40"
            >
              إلغاء التحديد
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {loading ? (
            <div className="py-10 text-center text-xs text-muted-foreground">
              جاري تحميل البطاقات التقنية…
            </div>
          ) : filteredCards.length === 0 ? (
            <div className="py-10 text-center text-xs text-muted-foreground border border-dashed rounded-lg">
              لا توجد بطاقات مطابقة.
            </div>
          ) : (
            <ul className="max-h-72 overflow-y-auto divide-y divide-border rounded-lg border border-border">
              {filteredCards.map((card) => {
                const existingStatus = existingStatusByCardId.get(card.id);
                const locked = existingStatus === 'DONE';
                const checked = selectedIds.has(card.id);
                return (
                  <li key={card.id}>
                    <label
                      className={`flex items-center justify-between gap-3 p-3 text-xs ${
                        locked
                          ? 'bg-muted/30 text-muted-foreground cursor-not-allowed'
                          : 'cursor-pointer hover:bg-muted/20'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={locked}
                          onChange={() => toggleCard(card.id)}
                          className="h-4 w-4 rounded border-input"
                        />
                        <div className="min-w-0">
                          <div className="font-medium text-foreground truncate">{card.titleAr}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {card.category} · {card.stepsCount} خطوات
                          </div>
                        </div>
                      </div>
                      {existingStatus && (
                        <span
                          className={`shrink-0 rounded px-2 py-0.5 text-[11px] font-medium ${
                            locked
                              ? 'bg-muted text-muted-foreground'
                              : checked
                                ? 'bg-emerald-500/10 text-emerald-700'
                                : 'bg-destructive/10 text-destructive'
                          }`}
                        >
                          {locked
                            ? STATUS_LABELS[existingStatus]
                            : checked
                              ? 'مضافة'
                              : 'ستُزال'}
                        </span>
                      )}
                    </label>
                  </li>
                );
              })}
            </ul>
          )}

          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-muted-foreground">
              إضافة: <strong className="text-foreground tabular-nums">{toAdd.length}</strong> ·
              إزالة: <strong className="text-destructive tabular-nums">{toRemove.length}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-muted transition-colors"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving || !hasChanges}
                className="inline-flex h-8 items-center justify-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {saving ? 'جاري الحفظ…' : 'حفظ التغييرات'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
