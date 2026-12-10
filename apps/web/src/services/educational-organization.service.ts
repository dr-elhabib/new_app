import type {
  FollowUpRow,
  GroupView,
  InterviewView,
  OrganizationFollowUpInput,
  OrganizationInterviewInput,
  OrganizationOverride,
  OrganizationOverrideDeleteQuery,
  OrganizationResponse,
  OrganizationSettingsRequest,
  OrganizationSettingsView,
  OrganizationStation,
} from '@oriachad/shared';
import { apiFetch, apiFetchBlob } from '@/lib/api';

const BASE = '/analyses/educational-organization';

export interface OrganizationSettingsSaveRequest {
  body: OrganizationSettingsRequest;
  version?: number;
}

export const educationalOrganizationService = {
  get: (station: OrganizationStation, run = false): Promise<OrganizationResponse> =>
    apiFetch<OrganizationResponse>(`${BASE}?station=${station}&run=${String(run)}`),

  getSettings: (): Promise<OrganizationSettingsView> =>
    apiFetch<OrganizationSettingsView>(`${BASE}/settings`),

  saveSettings: (input: OrganizationSettingsSaveRequest): Promise<OrganizationSettingsView> =>
    apiFetch<OrganizationSettingsView>(`${BASE}/settings`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  putOverride: (input: OrganizationOverride): Promise<OrganizationResponse> =>
    apiFetch<OrganizationResponse>(`${BASE}/overrides`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  deleteOverride: (params: OrganizationOverrideDeleteQuery): Promise<OrganizationResponse> => {
    const qs = new URLSearchParams({
      station: params.station,
      kind: params.kind,
    });
    if (params.studentId !== undefined) qs.set('studentId', String(params.studentId));
    if (params.rowKey !== undefined) qs.set('rowKey', params.rowKey);
    return apiFetch<OrganizationResponse>(`${BASE}/overrides?${qs.toString()}`, {
      method: 'DELETE',
    });
  },

  save: (station: OrganizationStation): Promise<{ savedAt: string }> =>
    apiFetch<{ savedAt: string }>(`${BASE}/save`, {
      method: 'POST',
      body: JSON.stringify({ station }),
    }),

  acceptGroup: (station: OrganizationStation, ruleId: number): Promise<GroupView> =>
    apiFetch<GroupView>(`${BASE}/groups`, {
      method: 'POST',
      body: JSON.stringify({ station, ruleId }),
    }),

  planInterview: (input: OrganizationInterviewInput): Promise<InterviewView> =>
    apiFetch<InterviewView>(`${BASE}/interviews`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  createFollowUp: (input: OrganizationFollowUpInput): Promise<FollowUpRow> =>
    apiFetch<FollowUpRow>(`${BASE}/follow-ups`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  exportXlsx: (station: OrganizationStation): Promise<Blob> =>
    apiFetchBlob(`${BASE}/export.xlsx?station=${station}`),
};
