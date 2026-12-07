'use client';

import type { ProgressiveWishChange } from '@oriachad/shared';
import { formatIsoDate } from '@/lib/dashboard-format';

interface DesireHistoryTimelineProps {
  changes: ProgressiveWishChange[];
  optionNameById: Record<number, string>;
}

function formatWishes(
  items: ProgressiveWishChange['after'],
  optionNameById: Record<number, string>,
): string {
  if (items.length === 0) return 'بدون رغبات';
  return [...items]
    .sort((a, b) => a.rank - b.rank)
    .map((w) => `ر${w.rank} ${optionNameById[w.optionId] ?? String(w.optionId)}`)
    .join('، ');
}

export function DesireHistoryTimeline({ changes, optionNameById }: DesireHistoryTimelineProps) {
  if (changes.length === 0) return null;

  return (
    <ul className="space-y-1.5 text-start text-xs text-slate-600">
      {changes.map((change) => {
        const date = formatIsoDate(change.changedAt);
        const wishes = formatWishes(change.after, optionNameById);
        const prefix = change.before.length === 0 ? `${date} ← الإدخال الأول: ` : `${date} ← `;
        const reason = change.reasonAr ? ` — ${change.reasonAr}` : '';
        return (
          <li key={change.id} className="flex items-start gap-2">
            <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-slate-400" aria-hidden="true" />
            <span>{`${prefix}${wishes}${reason}`}</span>
          </li>
        );
      })}
    </ul>
  );
}
