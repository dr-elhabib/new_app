import type {
  AdminOrientationOptionView,
  StreamProfileUpsertInput,
  StreamProfileView,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

/** Admin orientation options & stream profile configuration service. */
export const orientationAdminService = {
  listOptions: async (): Promise<AdminOrientationOptionView[]> => {
    const res = await apiFetch<AdminOrientationOptionView[]>('/admin/orientation/options');
    return Array.isArray(res) ? res : [];
  },

  upsertProfile: (
    optionId: number,
    input: StreamProfileUpsertInput,
  ): Promise<StreamProfileView> =>
    apiFetch<StreamProfileView>(`/admin/orientation/profiles/${optionId}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  copyFrom: (optionId: number, sourceOptionId: number): Promise<StreamProfileView> =>
    apiFetch<StreamProfileView>(
      `/admin/orientation/profiles/${optionId}/copy-from/${sourceOptionId}`,
      { method: 'POST' },
    ),
};
