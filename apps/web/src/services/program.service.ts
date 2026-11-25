import type {
  AutoFillReport,
  BuildProgramReport,
  BuildYearProgramInput,
  CopyWeekReport,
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
  yearItems: async (params: { status?: string; q?: string } = {}) => {
    const sp = new URLSearchParams();
    if (params.status) sp.set('status', params.status);
    if (params.q?.trim()) sp.set('q', params.q.trim());
    const qs = sp.toString();
    const res = await apiFetch<ProgramItemView[]>(`/program/year${qs ? `?${qs}` : ''}`);
    return Array.isArray(res) ? res : [];
  },

  /** Add selected (or all applicable) technical cards to the year program. */
  buildYear: (input?: BuildYearProgramInput) =>
    apiFetch<BuildProgramReport>('/program/year/build', {
      method: 'POST',
      body: input ? JSON.stringify(input) : undefined,
    }),

  updateYearItem: (id: number, input: UpdateProgramItemInput) =>
    apiFetch<ProgramItemView>(`/program/year/items/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  removeYearItem: (id: number) =>
    apiFetch<void>(`/program/year/items/${id}`, { method: 'DELETE' }),

  // ── Week ────────────────────────────────────────────────────────────────
  week: (week: number) => apiFetch<WeekView>(`/program/week/${week}`),

  /** Fill the week's empty slots from the year program. */
  autoFillWeek: (week: number) =>
    apiFetch<AutoFillReport>(`/program/week/${week}/auto-fill`, { method: 'POST' }),

  /** Copy slots from the previous week into `week` without overwriting existing cells. */
  copyPreviousWeek: (week: number) =>
    apiFetch<CopyWeekReport>(`/program/week/${week}/copy-previous`, { method: 'POST' }),

  /** Place, move (`moveFrom`) or write a custom entry into one slot. */
  putWeekSlot: (week: number, day: number, period: number, input: PutWeekSlotInput) =>
    apiFetch<WeekSlotView>(`/program/week/${week}/slots/${day}/${period}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  clearWeekSlot: (week: number, day: number, period: number) =>
    apiFetch<void>(`/program/week/${week}/slots/${day}/${period}`, { method: 'DELETE' }),
};
