import type {
  GroupView,
  InterviewView,
  OrientationOverrideView,
  OrientationStation,
  PreOrientationFinalizeInput,
  PreOrientationGenerateRequest,
  PreOrientationGroupInput,
  PreOrientationInterviewInput,
  PreOrientationOverrideUpsertInput,
  PreOrientationOverridesResponse,
  PreOrientationReopenInput,
  PreOrientationSettingsUpsertRequest,
  PreOrientationSettingsView,
  PreOrientationWorkspaceResponse,
} from '@oriachad/shared';
import { apiFetch, apiFetchBlob } from '@/lib/api';

const BASE = '/orientation/pre';

function normalizeOverrides(res: PreOrientationOverridesResponse): PreOrientationOverridesResponse {
  return { draftVersion: res.draftVersion, overrides: Array.isArray(res.overrides) ? res.overrides : [] };
}

function normalizeWorkspace(res: PreOrientationWorkspaceResponse): PreOrientationWorkspaceResponse {
  return {
    ...res,
    readiness: Array.isArray(res.readiness) ? res.readiness : [],
    overrides: Array.isArray(res.overrides) ? res.overrides : ([] as OrientationOverrideView[]),
    rules: Array.isArray(res.rules) ? res.rules : [],
    draft: res.draft ?? null,
    diffFromF1: res.diffFromF1 ?? null,
  };
}

const post = (path: string, body: object) =>
  apiFetch<PreOrientationWorkspaceResponse>(`${BASE}/${path}`, { method: 'POST', body: JSON.stringify(body) }).then(
    normalizeWorkspace,
  );

/** The pre-orientation workspace (التوجيه المسبق): one station's readiness, settings and draft. */
export const preOrientationService = {
  /** Readiness, settings and the station's draft; the server never runs the engine on its own. */
  getWorkspace: (station: OrientationStation): Promise<PreOrientationWorkspaceResponse> =>
    apiFetch<PreOrientationWorkspaceResponse>(`${BASE}?station=${station}`).then(normalizeWorkspace),

  /** 409 when `version` is no longer the stored one. */
  saveSettings: (input: PreOrientationSettingsUpsertRequest): Promise<PreOrientationSettingsView> =>
    apiFetch<PreOrientationSettingsView>(`${BASE}/settings`, { method: 'PUT', body: JSON.stringify(input) }),

  generate: (input: PreOrientationGenerateRequest): Promise<PreOrientationWorkspaceResponse> => post('generate', input),

  upsertOverride: (input: PreOrientationOverrideUpsertInput): Promise<PreOrientationOverridesResponse> =>
    apiFetch<PreOrientationOverridesResponse>(`${BASE}/overrides`, { method: 'PUT', body: JSON.stringify(input) }).then(
      normalizeOverrides,
    ),

  deleteOverride: (overrideId: number, version: number): Promise<PreOrientationOverridesResponse> =>
    apiFetch<PreOrientationOverridesResponse>(`${BASE}/overrides/${overrideId}?version=${version}`, {
      method: 'DELETE',
    }).then(normalizeOverrides),

  finalize: (input: PreOrientationFinalizeInput): Promise<PreOrientationWorkspaceResponse> => post('finalize', input),

  reopen: (input: PreOrientationReopenInput): Promise<PreOrientationWorkspaceResponse> => post('reopen', input),

  /** Creates (or completes) the group a rule proposed in the latest finalized copy. */
  acceptGroup: (input: PreOrientationGroupInput): Promise<GroupView> =>
    apiFetch<GroupView>(`${BASE}/groups`, { method: 'POST', body: JSON.stringify(input) }),

  /** A retry with the same `clientSubmissionId` returns the first interview. */
  planInterview: (input: PreOrientationInterviewInput): Promise<InterviewView> =>
    apiFetch<InterviewView>(`${BASE}/interviews`, { method: 'POST', body: JSON.stringify(input) }),

  /** The official minutes (PDF) of the station's latest finalized result. */
  downloadMinutes: (station: OrientationStation): Promise<Blob> => apiFetchBlob(`${BASE}/minutes?station=${station}`),
};
