import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch, apiFetchBlob } from '@/lib/api';
import { educationalOrganizationService } from './educational-organization.service';

vi.mock('@/lib/api', () => ({
  apiFetch: vi.fn(),
  apiFetchBlob: vi.fn(),
}));

describe('educationalOrganizationService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls GET /analyses/educational-organization with station and run', async () => {
    await educationalOrganizationService.get('T1', false);
    expect(apiFetch).toHaveBeenCalledWith(
      '/analyses/educational-organization?station=T1&run=false',
    );
  });

  it('calls settings GET and PUT', async () => {
    await educationalOrganizationService.getSettings();
    expect(apiFetch).toHaveBeenCalledWith('/analyses/educational-organization/settings');

    await educationalOrganizationService.saveSettings({
      body: { general: {}, rows: {}, extraRows: [], feeders: [], flows: {} },
      version: 1,
    });
    expect(apiFetch).toHaveBeenCalledWith('/analyses/educational-organization/settings', {
      method: 'PUT',
      body: JSON.stringify({
        body: { general: {}, rows: {}, extraRows: [], feeders: [], flows: {} },
        version: 1,
      }),
    });
  });

  it('calls PUT and DELETE overrides, POST save, groups, interviews, follow-ups', async () => {
    await educationalOrganizationService.putOverride({
      kind: 'GROUP_REQUEST',
      station: 'T1',
      rowKey: '1AM||',
      decision: 'REJECTED',
      value: null,
      reasonAr: 'سبب',
    });
    expect(apiFetch).toHaveBeenCalledWith('/analyses/educational-organization/overrides', {
      method: 'PUT',
      body: JSON.stringify({
        kind: 'GROUP_REQUEST',
        station: 'T1',
        rowKey: '1AM||',
        decision: 'REJECTED',
        value: null,
        reasonAr: 'سبب',
      }),
    });

    await educationalOrganizationService.deleteOverride({
      station: 'T1',
      kind: 'GROUP_REQUEST',
      rowKey: '1AM||',
    });
    expect(apiFetch).toHaveBeenCalledWith(
      '/analyses/educational-organization/overrides?station=T1&kind=GROUP_REQUEST&rowKey=1AM%7C%7C',
      { method: 'DELETE' },
    );

    await educationalOrganizationService.save('T1');
    expect(apiFetch).toHaveBeenCalledWith('/analyses/educational-organization/save', {
      method: 'POST',
      body: JSON.stringify({ station: 'T1' }),
    });

    await educationalOrganizationService.acceptGroup('T1', 5);
    expect(apiFetch).toHaveBeenCalledWith('/analyses/educational-organization/groups', {
      method: 'POST',
      body: JSON.stringify({ station: 'T1', ruleId: 5 }),
    });

    await educationalOrganizationService.planInterview({
      station: 'T1',
      ruleId: 5,
      studentId: 10,
      clientSubmissionId: '11111111-1111-4111-8111-111111111111',
    });
    expect(apiFetch).toHaveBeenCalledWith('/analyses/educational-organization/interviews', {
      method: 'POST',
      body: JSON.stringify({
        station: 'T1',
        ruleId: 5,
        studentId: 10,
        clientSubmissionId: '11111111-1111-4111-8111-111111111111',
      }),
    });

    await educationalOrganizationService.createFollowUp({
      station: 'T1',
      ruleId: 5,
      studentId: 10,
    });
    expect(apiFetch).toHaveBeenCalledWith('/analyses/educational-organization/follow-ups', {
      method: 'POST',
      body: JSON.stringify({ station: 'T1', ruleId: 5, studentId: 10 }),
    });
  });

  it('exportXlsx hits /analyses/educational-organization/export.xlsx?station=T1', async () => {
    await educationalOrganizationService.exportXlsx('T1');
    expect(apiFetchBlob).toHaveBeenCalledWith(
      '/analyses/educational-organization/export.xlsx?station=T1',
    );
  });
});
