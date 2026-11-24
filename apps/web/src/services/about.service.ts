import type { AboutInfo } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export const aboutService = {
  /** Version, build time and changelog shown in "عن التطبيق". */
  get: () => apiFetch<AboutInfo>('/about'),
};
