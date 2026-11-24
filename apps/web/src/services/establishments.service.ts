import type { EstablishmentOption } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export const establishmentsService = {
  wilayas: () => apiFetch<string[]>('/establishments/wilayas'),

  communes: (wilaya: string) =>
    apiFetch<string[]>(`/establishments/communes?wilaya=${encodeURIComponent(wilaya)}`),

  list: (wilaya: string, commune: string) =>
    apiFetch<EstablishmentOption[]>(
      `/establishments?wilaya=${encodeURIComponent(wilaya)}&commune=${encodeURIComponent(commune)}`,
    ),
};
