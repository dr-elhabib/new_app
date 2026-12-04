import type {
  AdviserSpecialtiesSaveResult,
  AdviserSpecialtiesView,
  PrintHeader,
  ProfileInput,
  ProfileView,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export const profileService = {
  /** The establishment profile (regime, contacts, logo and stamp). */
  get: () => apiFetch<ProfileView>('/profile'),

  update: (input: ProfileInput) =>
    apiFetch<void>('/profile', { method: 'PUT', body: JSON.stringify(input) }),

  /** Header block for printed documents, for the given (or current) year. */
  printHeader: (yearId?: number | null) =>
    apiFetch<PrintHeader>(`/profile/print-header${yearId ? `?yearId=${yearId}` : ''}`),

  /** Specialty ids the adviser's secondary school offers. */
  getSpecialties: async (): Promise<number[]> => {
    const res = await apiFetch<AdviserSpecialtiesView>('/profile/specialties');
    return Array.isArray(res?.offered) ? res.offered : [];
  },

  /** Replace the offered specialties; classes with a single offered specialty take it automatically. */
  saveSpecialties: (specialtyIds: number[]): Promise<AdviserSpecialtiesSaveResult> =>
    apiFetch<AdviserSpecialtiesSaveResult>('/profile/specialties', {
      method: 'PUT',
      body: JSON.stringify({ specialtyIds }),
    }),
};
