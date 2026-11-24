import type {
  CreateCardRequest,
  PublishCardInput,
  PublishReport,
  ReferenceCardDto,
  SchoolTypeOrAll,
  UpdateCardRequest,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

/** Admin authoring and publication of the official reference technical cards. */
export const adminCardsService = {
  list: () => apiFetch<ReferenceCardDto[]>('/admin/cards'),

  get: (id: number) => apiFetch<ReferenceCardDto>(`/admin/cards/${id}`),

  create: (input: CreateCardRequest) =>
    apiFetch<ReferenceCardDto>('/admin/cards', { method: 'POST', body: JSON.stringify(input) }),

  update: (id: number, input: UpdateCardRequest) =>
    apiFetch<ReferenceCardDto>(`/admin/cards/${id}`, { method: 'PUT', body: JSON.stringify(input) }),

  archive: (id: number) => apiFetch<void>(`/admin/cards/${id}/archive`, { method: 'POST' }),

  /** Push a card version to advisers (all, one school type, or a list of advisers). */
  publish: (id: number, input: PublishCardInput) =>
    apiFetch<PublishReport>(`/admin/cards/${id}/publish`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  /** The next free card code for a category and audience. */
  nextCode: (params: { categoryId?: number | null; audience?: SchoolTypeOrAll }) => {
    const sp = new URLSearchParams();
    if (params.categoryId) sp.set('categoryId', String(params.categoryId));
    if (params.audience) sp.set('audience', String(params.audience));
    return apiFetch<{ code: string }>(`/admin/cards/next-code?${sp.toString()}`);
  },
};
