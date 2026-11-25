'use client';

import { useEffect, useMemo, useState } from 'react';
import type { ProgramItemView } from '@oriachad/shared';
import { programService } from '@/services/program.service';

export interface WeekPlannedTasksSidebarProps {
  weekDates: string[];
  placedItemIds: Set<number>;
  onDragStartItem: (item: ProgramItemView) => void;
  onDragEndItem: () => void;
}

export function WeekPlannedTasksSidebar({
  weekDates,
  placedItemIds,
  onDragStartItem,
  onDragEndItem,
}: WeekPlannedTasksSidebarProps) {
  const [items, setItems] = useState<ProgramItemView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    programService
      .yearItems()
      .then((all) => {
        if (!cancelled) {
          setItems(all.filter((i) => i.status === 'PLANNED' || i.status === 'IN_PROGRESS'));
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'تعذّر تحميل مهام البرنامج السنوي.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const weekStart = weekDates[0] ?? '';
  const weekEnd = weekDates[4] ?? '';

  const visibleItems = useMemo(() => {
    if (showAll || !weekStart || !weekEnd) return items;
    return items.filter((i) => i.plannedStart <= weekEnd && i.plannedEnd >= weekStart);
  }, [items, showAll, weekStart, weekEnd]);

  return (
    <aside className="rounded-xl border border-border bg-card p-3 shadow-2xs space-y-3 h-fit">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-bold text-foreground">مهام البرنامج السنوي</h2>
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="text-[11px] text-primary hover:underline"
        >
          {showAll ? 'هذا الأسبوع فقط' : 'كل المهام المفتوحة'}
        </button>
      </div>

      <p className="text-[11px] text-muted-foreground leading-relaxed">
        اسحب أي مهمة وأفلتها في خانة فارغة بالجدول لبرمجتها.
      </p>

      {loading ? (
        <div className="py-6 text-center text-xs text-muted-foreground">جاري التحميل…</div>
      ) : error ? (
        <div role="alert" className="p-2 text-xs text-destructive bg-destructive/10 rounded-lg">
          {error}
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="py-6 text-center text-xs text-muted-foreground border border-dashed rounded-lg">
          لا توجد مهام مفتوحة في هذه الفترة
        </div>
      ) : (
        <ul className="space-y-2 max-h-[460px] overflow-y-auto pe-1">
          {visibleItems.map((item) => {
            const isPlaced = placedItemIds.has(item.id);
            return (
              <li
                key={item.id}
                draggable
                onDragStart={() => onDragStartItem(item)}
                onDragEnd={onDragEndItem}
                className={`rounded-lg border p-2.5 text-xs cursor-grab transition-colors ${
                  isPlaced
                    ? 'border-primary/30 bg-primary/5'
                    : 'border-border bg-background hover:border-primary/40 hover:bg-muted/30'
                }`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <span className="font-semibold text-foreground leading-snug">{item.titleAr}</span>
                  {isPlaced && (
                    <span className="shrink-0 rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                      مبرمجة
                    </span>
                  )}
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                  <span>
                    {item.plannedStart} ← {item.plannedEnd}
                  </span>
                  {item.progress.total > 0 && (
                    <span>
                      {item.progress.done}/{item.progress.total}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
