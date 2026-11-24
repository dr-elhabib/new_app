import type { PrintHeader, ProfileInput, ProfileView } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export const profileService = {
  /** The establishment profile (regime, contacts, logo and stamp). */
  get: () => apiFetch<ProfileView>('/profile'),

  update: (input: ProfileInput) =>
    apiFetch<void>('/profile', { method: 'PUT', body: JSON.stringify(input) }),

  /** Header block for printed documents, for the given (or current) year. */
  printHeader: (yearId?: number | null) =>
    apiFetch<PrintHeader>(`/profile/print-header${yearId ? `?yearId=${yearId}` : ''}`),
};
