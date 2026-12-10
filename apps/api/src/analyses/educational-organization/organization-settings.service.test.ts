import { describe, expect, it, vi } from 'vitest';
import {
  AppError,
  ErrorCode,
  organizationSettingsBodySchema,
  organizationSettingsUpsertSchema,
} from '@oriachad/shared';
import type { OwnerScope } from '../../access/scope';
import { OrganizationSettingsService } from './organization-settings.service';

const scope: OwnerScope = { adviserId: 10, yearId: 2026, readOnly: false };

function makeMocks() {
  const repo = {
    executor: {},
    findSettings: vi.fn().mockResolvedValue(null),
    findPreviousYearId: vi.fn().mockResolvedValue(null),
    upsertSettings: vi.fn().mockImplementation(async (_tx, _scope, body, version) => ({
      body,
      version: (version ?? 0) + 1,
      updatedAt: '2026-12-09T20:00:00Z',
    })),
  };
  const uow = {
    execute: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn({})),
  };
  const events = {
    emitDomain: vi.fn().mockResolvedValue(undefined),
  };
  return { repo, uow, events };
}

describe('OrganizationSettingsService', () => {
  it('get returns the parsed defaults when nothing is stored (version 0, updatedAt null)', async () => {
    const { repo, uow, events } = makeMocks();
    const svc = new OrganizationSettingsService(repo as never, uow as never, events as never);

    const view = await svc.get(scope);
    expect(view.version).toBe(0);
    expect(view.updatedAt).toBeNull();
    expect(view.body.general.defaultMaxPerGroup).toBe(40);
    expect(view.body.feeders).toEqual([]);
  });

  it('get prefills last year feeder names with zero counts when this year has no settings', async () => {
    const { repo, uow, events } = makeMocks();
    repo.findPreviousYearId.mockResolvedValue(2025);
    repo.findSettings
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        body: organizationSettingsBodySchema.parse({
          general: {},
          feeders: [
            {
              id: '11111111-1111-4111-8111-111111111111',
              nameAr: 'ابتدائية النور',
              registered: 120,
              expectedPass: 100,
              enrolHerePct: 80,
              toST: null,
              toL: null,
            },
          ],
        }),
        version: 2,
        updatedAt: '2025-12-01T10:00:00Z',
      });

    const svc = new OrganizationSettingsService(repo as never, uow as never, events as never);
    const view = await svc.get(scope);

    expect(view.version).toBe(0);
    expect(view.body.feeders).toHaveLength(1);
    expect(view.body.feeders[0]!.nameAr).toBe('ابتدائية النور');
    expect(view.body.feeders[0]!.registered).toBe(0);
    expect(view.body.feeders[0]!.expectedPass).toBe(0);
    expect(view.body.feeders[0]!.id).not.toBe('11111111-1111-4111-8111-111111111111');
  });

  it('save with a stale version -> CONFLICT', async () => {
    const { repo, uow, events } = makeMocks();
    repo.upsertSettings.mockRejectedValue(new AppError(ErrorCode.CONFLICT));
    const svc = new OrganizationSettingsService(repo as never, uow as never, events as never);

    await expect(
      svc.save(scope, {
        body: organizationSettingsBodySchema.parse({ general: {} }),
        version: 1,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.CONFLICT });
  });

  it('save rejects toST + toL > expectedPass through the schema', () => {
    const res = organizationSettingsUpsertSchema.safeParse({
      body: {
        general: {},
        feeders: [
          {
            id: '11111111-1111-4111-8111-111111111111',
            nameAr: 'متوسطة الأمل',
            registered: 100,
            expectedPass: 80,
            enrolHerePct: null,
            toST: 50,
            toL: 31,
          },
        ],
      },
    });
    expect(res.success).toBe(false);
  });

  it('read-only scope -> FORBIDDEN', async () => {
    const { repo, uow, events } = makeMocks();
    const svc = new OrganizationSettingsService(repo as never, uow as never, events as never);

    await expect(
      svc.save(
        { ...scope, readOnly: true },
        { body: organizationSettingsBodySchema.parse({ general: {} }) },
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FORBIDDEN });
  });
});
