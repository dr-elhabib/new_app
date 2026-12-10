import { describe, expect, it, vi } from 'vitest';
import {
  ErrorCode,
  calculateOrganization,
  organizationFixtureMiddle,
} from '@oriachad/shared';
import type { OwnerScope } from '../../access/scope';
import { OrganizationActionsService } from './organization-actions.service';

const scope: OwnerScope = { adviserId: 10, yearId: 2026, readOnly: false };

function makeMocks() {
  const input = organizationFixtureMiddle();
  const result = calculateOrganization(input);
  const repo = {
    executor: {},
    loadSnapshot: vi.fn().mockResolvedValue({
      savedAt: new Date('2026-12-09T10:00:00Z'),
      inputsVersion: null,
      payload: { result, resolved: input.rules, settings: input.settings },
    }),
    setGroupDiagnosis: vi.fn().mockResolvedValue(undefined),
    findOpenFollowUpForDiagnosis: vi.fn().mockResolvedValue(88),
  };
  const uow = {
    execute: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn({})),
  };
  const groups = {
    upsertForRule: vi.fn().mockResolvedValue(77),
    get: vi.fn().mockResolvedValue({ id: 77, nameAr: 'على عتبة الانتقال' }),
  };
  const interviews = {
    createOnce: vi.fn().mockResolvedValue({ view: { id: 55 }, created: true }),
  };
  const followUps = {
    get: vi.fn().mockResolvedValue({ id: 88 }),
    create: vi.fn().mockResolvedValue({ id: 89 }),
  };
  const events = {
    emitDomain: vi.fn().mockResolvedValue(undefined),
  };
  return { input, result, repo, uow, groups, interviews, followUps, events };
}

describe('OrganizationActionsService', () => {
  it('acceptGroup without a saved snapshot -> CONFLICT', async () => {
    const { repo, uow, groups, interviews, followUps, events } = makeMocks();
    repo.loadSnapshot.mockResolvedValue(null);
    const svc = new OrganizationActionsService(
      uow as never,
      repo as never,
      groups as never,
      interviews as never,
      followUps as never,
      events as never,
    );

    await expect(svc.acceptGroup(scope, 'T1', 1)).rejects.toMatchObject({
      code: ErrorCode.CONFLICT,
    });
  });

  it('acceptGroup creates a guidance group with the rule proposed students', async () => {
    const { result, repo, uow, groups, interviews, followUps, events } = makeMocks();
    const svc = new OrganizationActionsService(
      uow as never,
      repo as never,
      groups as never,
      interviews as never,
      followUps as never,
      events as never,
    );

    const view = await svc.acceptGroup(scope, 'T1', 1);
    expect(view.id).toBe(77);
    expect(groups.upsertForRule).toHaveBeenCalledWith(
      expect.anything(),
      scope,
      expect.objectContaining({
        ruleKey: '1',
        studentIds: result.proposedGroups[0]!.studentIds,
      }),
    );
  });

  it('planInterview is idempotent on clientSubmissionId (201 then 200)', async () => {
    const { repo, uow, groups, interviews, followUps, events } = makeMocks();
    interviews.createOnce
      .mockResolvedValueOnce({ view: { id: 55 }, created: true })
      .mockResolvedValueOnce({ view: { id: 55 }, created: false });
    const svc = new OrganizationActionsService(
      uow as never,
      repo as never,
      groups as never,
      interviews as never,
      followUps as never,
      events as never,
    );

    const first = await svc.planInterview(scope, {
      station: 'T1',
      ruleId: 1,
      studentId: 1,
      clientSubmissionId: '11111111-1111-4111-8111-111111111111',
    });
    const second = await svc.planInterview(scope, {
      station: 'T1',
      ruleId: 1,
      studentId: 1,
      clientSubmissionId: '11111111-1111-4111-8111-111111111111',
    });
    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.view.id).toBe(55);
  });

  it('createFollowUp returns the existing open one (200)', async () => {
    const { repo, uow, groups, interviews, followUps, events } = makeMocks();
    const svc = new OrganizationActionsService(
      uow as never,
      repo as never,
      groups as never,
      interviews as never,
      followUps as never,
      events as never,
    );

    const res = await svc.createFollowUp(scope, {
      station: 'T1',
      ruleId: 1,
      studentId: 1,
    });
    expect(res.created).toBe(false);
    expect(res.view.id).toBe(88);
  });
});
