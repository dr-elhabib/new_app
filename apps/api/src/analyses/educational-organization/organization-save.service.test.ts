import { describe, expect, it, vi } from 'vitest';
import {
  AnalysisCode,
  ErrorCode,
  organizationFixtureMiddle,
} from '@oriachad/shared';
import type { OwnerScope } from '../../access/scope';
import { OrganizationSaveService } from './organization-save.service';

const scope: OwnerScope = { adviserId: 10, yearId: 2026, readOnly: false };

describe('OrganizationSaveService', () => {
  it('save writes snapshot, history and completion in one UnitOfWork, then refreshes cards', async () => {
    const input = organizationFixtureMiddle();
    const repo = {
      executor: {},
      inputsVersion: vi.fn().mockResolvedValue(new Date('2026-12-09T10:00:00Z')),
      saveSnapshot: vi.fn().mockResolvedValue(undefined),
    };
    const orgSvc = {
      compute: vi.fn().mockResolvedValue({
        response: {
          station: 'T1',
          readiness: [],
          result: { establishment: { headcount: 100 } },
          input,
        },
        resolved: input.rules,
      }),
    };
    const uow = {
      execute: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn({ tx: true })),
    };
    const completions = { upsertCompletion: vi.fn().mockResolvedValue(undefined) };
    const cards = { compute: vi.fn().mockResolvedValue(undefined) };
    const events = { emitDomain: vi.fn().mockResolvedValue(undefined) };

    const svc = new OrganizationSaveService(
      uow as never,
      repo as never,
      orgSvc as never,
      completions as never,
      cards as never,
      events as never,
    );

    const out = await svc.save(scope, 'T1');
    expect(out.savedAt).toBeTruthy();
    expect(uow.execute).toHaveBeenCalledTimes(1);
    expect(repo.saveSnapshot).toHaveBeenCalledTimes(1);
    expect(completions.upsertCompletion).toHaveBeenCalledWith(
      { tx: true },
      scope,
      AnalysisCode.EDUCATIONAL_ORGANIZATION,
      null,
    );
    expect(cards.compute).toHaveBeenCalledWith(scope);
    expect(events.emitDomain).toHaveBeenCalledTimes(2);
  });

  it('save with blocking readiness -> CONFLICT', async () => {
    const orgSvc = {
      compute: vi.fn().mockResolvedValue({
        response: {
          station: 'T1',
          readiness: [{ code: 'NO_ENROLLMENTS', level: 'BLOCKING' }],
          result: null,
          input: null,
        },
        resolved: [],
      }),
    };
    const svc = new OrganizationSaveService(
      {} as never,
      {} as never,
      orgSvc as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(svc.save(scope, 'T1')).rejects.toMatchObject({ code: ErrorCode.CONFLICT });
  });

  it('read-only scope -> FORBIDDEN', async () => {
    const svc = new OrganizationSaveService(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(svc.save({ ...scope, readOnly: true }, 'T1')).rejects.toMatchObject({
      code: ErrorCode.FORBIDDEN,
    });
  });
});
