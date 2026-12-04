import type {
  AdminOrientationOptionView,
  OrientationOptionUpsertRequest,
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

  /** Adds an option to the national catalogue; 409 when it repeats another one. */
  createOption: (input: OrientationOptionUpsertRequest): Promise<AdminOrientationOptionView> =>
    apiFetch<AdminOrientationOptionView>('/admin/orientation/options', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  /** 409 when wishes point to the option and its level, stream, type or target changes. */
  updateOption: (optionId: number, input: OrientationOptionUpsertRequest): Promise<AdminOrientationOptionView> =>
    apiFetch<AdminOrientationOptionView>(`/admin/orientation/options/${optionId}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  /** 409 while wishes or overrides point to the option. */
  deleteOption: (optionId: number): Promise<void> =>
    apiFetch<void>(`/admin/orientation/options/${optionId}`, { method: 'DELETE' }),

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
