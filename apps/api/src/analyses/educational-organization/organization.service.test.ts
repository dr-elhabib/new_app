import { describe, expect, it, vi } from 'vitest';
import {
  ErrorCode,
  organizationFixtureMiddle,
  organizationOverrideInputSchema,
} from '@oriachad/shared';
import type { OwnerScope } from '../../access/scope';
import { OrganizationService } from './organization.service';

const scope: OwnerScope = { adviserId: 10, yearId: 2026, readOnly: false };

function makeMocks() {
  const input = organizationFixtureMiddle();
  const repo = {
    executor: {},
    loadSnapshot: vi.fn().mockResolvedValue(null),
    listSnapshotHistory: vi.fn().mockResolvedValue([]),
    inputsVersion: vi.fn().mockResolvedValue(new Date('2026-12-09T10:00:00Z')),
    findHandledActionLinks: vi.fn().mockResolvedValue({}),
    upsertOverride: vi.fn().mockResolvedValue(undefined),
    deleteOverride: vi.fn().mockResolvedValue(undefined),
  };
  const inputs = {
    load: vi.fn().mockResolvedValue({
      input,
      counts: {
        enrollments: 100,
        studentsWithTermGrades: 100,
        studentsWithoutAverage: 0,
        rowsMissingRules: 0,
        sourcesNot100: 0,
        flowsToClosedRow: 0,
        entryLevelHasFeeders: true,
        rules: 3,
        readOnly: false,
      },
      resolved: input.rules,
    }),
  };
  const settingsSvc = {
    get: vi.fn().mockResolvedValue({
      body: input.settings,
      version: 1,
      updatedAt: '2026-12-09T10:00:00Z',
    }),
  };
  const uow = {
    execute: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn({})),
  };
  const events = {
    emitDomain: vi.fn().mockResolvedValue(undefined),
  };
  return { input, repo, inputs, settingsSvc, uow, events };
}

describe('OrganizationService', () => {
  it('run=false returns readiness and a null result', async () => {
    const { repo, inputs, settingsSvc, uow, events } = makeMocks();
    const svc = new OrganizationService(
      repo as never,
      inputs as never,
      settingsSvc as never,
      uow as never,
      events as never,
    );
    const { response } = await svc.compute(scope, 'T1', false);
    expect(response.result).toBeNull();
    expect(response.input).toBeNull();
    expect(response.readiness).toEqual([]);
  });

  it('a blocking readiness returns a null result even with run=true', async () => {
    const { repo, inputs, settingsSvc, uow, events } = makeMocks();
    inputs.load.mockResolvedValueOnce({
      ...(await inputs.load()),
      counts: {
        enrollments: 0,
        studentsWithTermGrades: 0,
        studentsWithoutAverage: 0,
        rowsMissingRules: 0,
        sourcesNot100: 0,
        flowsToClosedRow: 0,
        entryLevelHasFeeders: false,
        rules: 0,
        readOnly: false,
      },
    });
    const svc = new OrganizationService(
      repo as never,
      inputs as never,
      settingsSvc as never,
      uow as never,
      events as never,
    );
    const { response } = await svc.compute(scope, 'T1', true);
    expect(response.result).toBeNull();
    expect(response.readiness.some((r) => r.level === 'BLOCKING')).toBe(true);
  });

  it('run=true returns calculateOrganization result for the loaded input', async () => {
    const { repo, inputs, settingsSvc, uow, events } = makeMocks();
    const svc = new OrganizationService(
      repo as never,
      inputs as never,
      settingsSvc as never,
      uow as never,
      events as never,
    );
    const { response } = await svc.compute(scope, 'T1', true);
    expect(response.result).not.toBeNull();
    expect(response.input).not.toBeNull();
    expect(response.result!.establishment.proposedNew).toBe(1);
  });

  it('read-only year returns saved snapshot, never recomputes, and overrides are refused', async () => {
    const { input, repo, inputs, settingsSvc, uow, events } = makeMocks();
    const svc = new OrganizationService(
      repo as never,
      inputs as never,
      settingsSvc as never,
      uow as never,
      events as never,
    );
    const savedResult = (await svc.compute(scope, 'T1', true)).response.result!;
    repo.loadSnapshot.mockResolvedValue({
      savedAt: new Date('2026-12-01T10:00:00Z'),
      inputsVersion: new Date('2026-12-01T09:00:00Z'),
      payload: { result: savedResult, resolved: input.rules, settings: input.settings },
    });
    inputs.load.mockClear();

    const roScope: OwnerScope = { ...scope, readOnly: true };
    const { response } = await svc.compute(roScope, 'T1', true);
    expect(inputs.load).not.toHaveBeenCalled();
    expect(response.readiness).toEqual([{ code: 'PAST_YEAR_HISTORY_ONLY', level: 'OK' }]);
    expect(response.result).toEqual(savedResult);

    await expect(
      svc.putOverride(roScope, {
        kind: 'GROUP_REQUEST',
        station: 'T1',
        rowKey: '1AM||',
        decision: 'REJECTED',
        value: null,
        reasonAr: 'سبب',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.FORBIDDEN });
  });

  it('stale is true when inputsVersion moved after the save', async () => {
    const { input, repo, inputs, settingsSvc, uow, events } = makeMocks();
    const svc = new OrganizationService(
      repo as never,
      inputs as never,
      settingsSvc as never,
      uow as never,
      events as never,
    );
    const savedResult = (await svc.compute(scope, 'T1', true)).response.result!;
    repo.loadSnapshot.mockResolvedValue({
      savedAt: new Date('2026-12-01T10:00:00Z'),
      inputsVersion: new Date('2026-12-01T09:00:00Z'),
      payload: { result: savedResult, resolved: input.rules, settings: input.settings },
    });
    repo.inputsVersion.mockResolvedValue(new Date('2026-12-02T10:00:00Z'));

    const { response } = await svc.compute(scope, 'T1', false);
    expect(response.saved).toEqual({
      savedAt: '2026-12-01T10:00:00.000Z',
      stale: true,
    });
  });

  it('T1T2 carries stationComparison against saved T1; T1 carries null', async () => {
    const { input, repo, inputs, settingsSvc, uow, events } = makeMocks();
    const svc = new OrganizationService(
      repo as never,
      inputs as never,
      settingsSvc as never,
      uow as never,
      events as never,
    );
    const t1Result = (await svc.compute(scope, 'T1', true)).response.result!;
    repo.loadSnapshot.mockImplementation(async (_exec, _scope, st) =>
      st === 'T1'
        ? {
            savedAt: new Date('2026-12-01T10:00:00Z'),
            inputsVersion: null,
            payload: { result: t1Result, resolved: input.rules, settings: input.settings },
          }
        : null,
    );

    const rT1 = await svc.compute(scope, 'T1', true);
    expect(rT1.response.stationComparison).toBeNull();

    const rT1T2 = await svc.compute(scope, 'T1T2', true);
    expect(rT1T2.response.stationComparison).not.toBeNull();
    expect(rT1T2.response.stationComparison!.againstLabelAr).toBe('الفصل الأول');
  });

  it('PUT overrides with MODIFIED and no value -> 400 schema rejection', () => {
    const res = organizationOverrideInputSchema.safeParse({
      kind: 'GROUP_REQUEST',
      station: 'T1',
      rowKey: '1AM||',
      decision: 'MODIFIED',
      value: null,
      reasonAr: 'سبب',
    });
    expect(res.success).toBe(false);
  });

  it('run=false returns saved snapshot result when one exists and readiness is not blocked', async () => {
    const { input, repo, inputs, settingsSvc, uow, events } = makeMocks();
    const { calculateOrganization } = await import('@oriachad/shared');
    const savedResult = calculateOrganization(input);
    repo.loadSnapshot.mockResolvedValue({
      savedAt: new Date('2026-12-09T10:00:00Z'),
      inputsVersion: new Date('2026-12-09T10:00:00Z'),
      payload: { result: savedResult, resolved: input.rules, settings: input.settings },
    });
    const svc = new OrganizationService(
      repo as never,
      inputs as never,
      settingsSvc as never,
      uow as never,
      events as never,
    );

    const { response } = await svc.compute(scope, 'T1', false);
    expect(response.result).toEqual(savedResult);
    expect(response.input).not.toBeNull();
    expect(response.saved).toEqual({ savedAt: '2026-12-09T10:00:00.000Z', stale: false });
  });
});
