import type { TechnicalCardRow } from '@oriachad/shared';

/** Origin badge (3.4): reference copy, modified copy, own card, clone. */
export function originBadge(card: Pick<TechnicalCardRow, 'origin' | 'isModified'>): {
  label: string;
  className: string;
} {
  if (card.origin === 'OWN') return { label: 'خاصة', className: 'bg-violet-100 text-violet-800' };
  if (card.origin === 'CLONE') return { label: 'منسوخة', className: 'bg-sky-100 text-sky-800' };
  if (card.isModified) return { label: 'معدّلة', className: 'bg-amber-100 text-amber-800' };
  return { label: 'مرجعية', className: 'bg-emerald-100 text-emerald-800' };
}
