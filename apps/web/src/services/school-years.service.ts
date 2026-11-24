import type { SchoolYearCalendarView, SchoolYearDto } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

export const schoolYearsService = {
  /** Published years, newest first (header year selector, program screens). */
  listPublished: () => apiFetch<SchoolYearDto[]>('/school-years'),

  /** A year's terms and holidays. */
  calendar: (yearId: number) => apiFetch<SchoolYearCalendarView>(`/school-years/${yearId}/calendar`),
};
