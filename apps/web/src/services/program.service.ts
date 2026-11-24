import type {
  AutoFillReport,
  BuildProgramReport,
  ProgramItemView,
  PutWeekSlotInput,
  UpdateProgramItemInput,
  WeekSlotView,
  WeekView,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

/** The adviser's yearly program (cards scheduled across the year) and weekly timetable. */
export const programService = {
  // ── Year ────────────────────────────────────────────────────────────────
  yearItems: (params: { status?: string; q?: string } = {}) => {
    const sp = new URLSearchParams();
    if (params.status) sp.set('status', params.status);
    if (params.q?.trim()) sp.set('q', params.q.trim());
    const qs = sp.toString();
    return apiFetch<ProgramItemView[]>(`/program/year${qs ? `?${qs}` : ''}`);
  },

  /** Add every applicable technical card to the year program (existing ones are skipped). */
  buildYear: () => apiFetch<BuildProgramReport>('/program/year/build', { method: 'POST' }),

  updateYearItem: (id: number, input: UpdateProgramItemInput) =>
    apiFetch<ProgramItemView>(`/program/year/items/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  // ── Week ────────────────────────────────────────────────────────────────
  week: (week: number) => apiFetch<WeekView>(`/program/week/${week}`),

  /** Fill the week's empty slots from the year program. */
  autoFillWeek: (week: number) =>
    apiFetch<AutoFillReport>(`/program/week/${week}/auto-fill`, { method: 'POST' }),

  /** Place, move (`moveFrom`) or write a custom entry into one slot. */
  putWeekSlot: (week: number, day: number, period: number, input: PutWeekSlotInput) =>
    apiFetch<WeekSlotView>(`/program/week/${week}/slots/${day}/${period}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  clearWeekSlot: (week: number, day: number, period: number) =>
    apiFetch<void>(`/program/week/${week}/slots/${day}/${period}`, { method: 'DELETE' }),
};
