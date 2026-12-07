import type {
  FollowUpRow,
  GroupView,
  InterviewView,
  OrientationStation,
  ProgressiveFinalizeInput,
  ProgressiveFollowUpInput,
  ProgressiveGenerateRequest,
  ProgressiveGroupInput,
  ProgressiveInterviewInput,
  ProgressiveNoteUpsertInput,
  ProgressiveNoteView,
  ProgressiveReopenInput,
  ProgressiveWorkspaceResponse,
} from '@oriachad/shared';
import { apiFetch, apiFetchBlob } from '@/lib/api';

const BASE = '/orientation/progressive';

function normalizeWorkspace(res: ProgressiveWorkspaceResponse): ProgressiveWorkspaceResponse {
  return {
    ...res,
    readiness: Array.isArray(res.readiness) ? res.readiness : [],
    notes: Array.isArray(res.notes) ? res.notes : [],
    handled: res.handled ?? {},
    rules: Array.isArray(res.rules) ? res.rules : [],
    draft: res.draft ?? null,
  };
}

const postWorkspace = (path: string, body: object) =>
  apiFetch<ProgressiveWorkspaceResponse>(`${BASE}/${path}`, {
    method: 'POST',
    body: JSON.stringify(body),
  }).then(normalizeWorkspace);

export const progressiveOrientationService = {
  get: (station: OrientationStation): Promise<ProgressiveWorkspaceResponse> =>
    apiFetch<ProgressiveWorkspaceResponse>(`${BASE}?station=${station}`).then(normalizeWorkspace),

  generate: (input: ProgressiveGenerateRequest): Promise<ProgressiveWorkspaceResponse> =>
    postWorkspace('generate', input),

  saveNote: (
    input: ProgressiveNoteUpsertInput,
  ): Promise<{ version: number; notes: ProgressiveNoteView[] }> =>
    apiFetch<{ version: number; notes: ProgressiveNoteView[] }>(`${BASE}/notes`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  finalize: (input: ProgressiveFinalizeInput): Promise<ProgressiveWorkspaceResponse> =>
    postWorkspace('finalize', input),

  reopen: (input: ProgressiveReopenInput): Promise<ProgressiveWorkspaceResponse> =>
    postWorkspace('reopen', input),

  acceptGroup: (input: ProgressiveGroupInput): Promise<GroupView> =>
    apiFetch<GroupView>(`${BASE}/groups`, { method: 'POST', body: JSON.stringify(input) }),

  planInterview: (input: ProgressiveInterviewInput): Promise<InterviewView> =>
    apiFetch<InterviewView>(`${BASE}/interviews`, { method: 'POST', body: JSON.stringify(input) }),

  openFollowUp: (input: ProgressiveFollowUpInput): Promise<FollowUpRow> =>
    apiFetch<FollowUpRow>(`${BASE}/follow-ups`, { method: 'POST', body: JSON.stringify(input) }),

  minutesUrl: (station: OrientationStation): string => `${BASE}/minutes?station=${station}`,

  cardsUrl: (station: OrientationStation, classId: number): string =>
    `${BASE}/cards?station=${station}&classId=${classId}`,

  downloadCards: (station: OrientationStation, classId: number): Promise<Blob> =>
    apiFetchBlob(`${BASE}/cards?station=${station}&classId=${classId}`),
};
