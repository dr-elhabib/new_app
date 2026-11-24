import type { HelpArticleView } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export const helpService = {
  /** The article attached to one screen (the header "؟" drawer). */
  forScreen: (screenKey: string) =>
    apiFetch<HelpArticleView>(`/help?screenKey=${encodeURIComponent(screenKey)}`),

  /** Every published article, optionally limited to one category. */
  listAll: (category?: string | null) =>
    apiFetch<HelpArticleView[]>(
      `/help/all${category ? `?category=${encodeURIComponent(category)}` : ''}`,
    ),

  /** Server-side search, so Arabic spelling variants match the same way everywhere. */
  search: (q: string, category?: string | null) => {
    const params = new URLSearchParams({ q });
    if (category) params.set('category', category);
    return apiFetch<HelpArticleView[]>(`/help/search?${params.toString()}`);
  },
};
