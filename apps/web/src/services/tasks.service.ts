import type { StepDoneInput, TaskDoneInput, TaskView } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';

/** One program item being carried out: its steps, completion and feedback. */
export const tasksService = {
  get: (id: number) => apiFetch<TaskView>(`/tasks/${id}`),

  start: (id: number) => apiFetch<TaskView>(`/tasks/${id}/start`, { method: 'POST' }),

  reopen: (id: number) => apiFetch<TaskView>(`/tasks/${id}/reopen`, { method: 'POST' }),

  completeStep: (id: number, position: number, input: StepDoneInput) =>
    apiFetch<TaskView>(`/tasks/${id}/steps/${position}/done`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  undoStep: (id: number, position: number) =>
    apiFetch<TaskView>(`/tasks/${id}/steps/${position}/undo`, { method: 'POST' }),

  trackDownload: (id: number, position: number) =>
    apiFetch<TaskView>(`/tasks/${id}/steps/${position}/track-download`, { method: 'POST' }),

  complete: (id: number, input: TaskDoneInput) =>
    apiFetch<TaskView>(`/tasks/${id}/done`, { method: 'POST', body: JSON.stringify(input) }),
};
