import { describe, expect, it, vi } from 'vitest';
import {
  AppError,
  ErrorCode,
  type DevTodoDetailView,
  type DevTodoSummaryView,
} from '@oriachad/shared';
import type { Database } from '../db/client';
import type { FilesService } from '../files/files.service';
import type { DevTodosAdminRepository } from './dev-todos.repository';
import { DevTodosAdminService } from './dev-todos.service';

function makeSummary(overrides: Partial<DevTodoSummaryView> = {}): DevTodoSummaryView {
  return {
    id: 1,
    title: 'Fix login redirect',
    type: 'feature',
    status: 'draft',
    priority: 'medium',
    parentTodoId: null,
    childBugCount: 0,
    reportedAt: null,
    publishedAt: null,
    createdAt: '2026-11-28T10:00:00.000Z',
    updatedAt: '2026-11-28T10:00:00.000Z',
    ...overrides,
  };
}

function makeDetail(overrides: Partial<DevTodoDetailView> = {}): DevTodoDetailView {
  return {
    ...makeSummary(overrides),
    description: null,
    parent: null,
    childBugs: [],
    events: [],
    comments: [],
    attachments: [],
    ...overrides,
  };
}

function createMockFilesService() {
  return {
    save: vi.fn(),
    openInternal: vi.fn(),
  } as unknown as FilesService;
}

function makeStatus(key: string) {
  return {
    id: 1,
    key,
    labelAr: key,
    color: 'slate' as const,
    position: 0,
    isInitial: key === 'draft',
    isTerminal: key === 'published',
  };
}

function createMockDb() {
  const tx = { __isTx: true };
  const db = {
    transaction: vi.fn(async (cb: (txArg: unknown) => Promise<unknown>) => cb(tx)),
  } as unknown as Database;
  return { db, tx };
}

describe('DevTodosAdminService', () => {
  it('create inserts todo with reportedAt when initialStatus is reported, inserts created event in same tx, and returns detail view', async () => {
    const { db, tx } = createMockDb();
    const detail = makeDetail({
      id: 42,
      status: 'reported',
      reportedAt: '2026-11-28T12:00:00.000Z',
    });

    const repo = {
      findStatusByKey: vi.fn(async (_ex: unknown, key: string) => makeStatus(key)),
      insertTodo: vi.fn().mockResolvedValue({ id: 42 }),
      insertEvent: vi.fn().mockResolvedValue(undefined),
      findDetailById: vi.fn().mockResolvedValue(detail),
    } as unknown as DevTodosAdminRepository;

    const service = new DevTodosAdminService(db, repo, createMockFilesService());
    const result = await service.create(7, {
      title: 'Fix login redirect',
      type: 'feature',
      priority: 'medium',
      initialStatus: 'reported',
    });

    expect(result).toEqual(detail);
    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(repo.insertTodo).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        title: 'Fix login redirect',
        type: 'feature',
        status: 'reported',
        priority: 'medium',
        parentTodoId: null,
        createdByUserId: 7,
        reportedAt: expect.any(Date),
        publishedAt: null,
      }),
    );
    expect(repo.insertEvent).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        todoId: 42,
        eventType: 'created',
        toStatus: 'reported',
        actorUserId: 7,
      }),
    );
    expect(repo.findDetailById).toHaveBeenCalledWith(tx, 42);
  });

  it('transition throws NOT_FOUND when todo does not exist', async () => {
    const { db, tx } = createMockDb();
    const repo = {
      findSummaryById: vi.fn().mockResolvedValue(null),
      findStatusByKey: vi.fn(async (_ex: unknown, key: string) => makeStatus(key)),
      conditionalTransitionStatus: vi.fn(),
      insertEvent: vi.fn(),
    } as unknown as DevTodosAdminRepository;

    const service = new DevTodosAdminService(db, repo, createMockFilesService());

    await expect(
      service.transition(999, 7, { toStatus: 'reported' }),
    ).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    } satisfies Partial<AppError>);

    expect(repo.findSummaryById).toHaveBeenCalledWith(tx, 999);
    expect(repo.conditionalTransitionStatus).not.toHaveBeenCalled();
    expect(repo.insertEvent).not.toHaveBeenCalled();
  });

  it.each([
    { from: 'draft' as const, to: 'draft' as const },
    { from: 'reported' as const, to: 'reported' as const },
  ])(
    'transition throws CONFLICT on same-status transition ($from -> $to) without calling conditionalTransitionStatus',
    async ({ from, to }) => {
      const { db, tx } = createMockDb();
      const repo = {
        findSummaryById: vi.fn().mockResolvedValue(makeSummary({ id: 5, status: from })),
        findStatusByKey: vi.fn(async (_ex: unknown, key: string) => makeStatus(key)),
        conditionalTransitionStatus: vi.fn(),
        insertEvent: vi.fn(),
      } as unknown as DevTodosAdminRepository;

      const service = new DevTodosAdminService(db, repo, createMockFilesService());

      await expect(service.transition(5, 7, { toStatus: to })).rejects.toMatchObject({
        code: ErrorCode.CONFLICT,
      } satisfies Partial<AppError>);

      expect(repo.findSummaryById).toHaveBeenCalledWith(tx, 5);
      expect(repo.conditionalTransitionStatus).not.toHaveBeenCalled();
      expect(repo.insertEvent).not.toHaveBeenCalled();
    },
  );

  it('transition throws CONFLICT on concurrent race when conditionalTransitionStatus returns false, without inserting an event', async () => {
    const { db, tx } = createMockDb();
    const repo = {
      findSummaryById: vi.fn().mockResolvedValue(makeSummary({ id: 5, status: 'draft' })),
      findStatusByKey: vi.fn(async (_ex: unknown, key: string) => makeStatus(key)),
      conditionalTransitionStatus: vi.fn().mockResolvedValue(false),
      insertEvent: vi.fn(),
    } as unknown as DevTodosAdminRepository;

    const service = new DevTodosAdminService(db, repo, createMockFilesService());

    await expect(
      service.transition(5, 7, { toStatus: 'reported' }),
    ).rejects.toMatchObject({
      code: ErrorCode.CONFLICT,
    } satisfies Partial<AppError>);

    expect(repo.conditionalTransitionStatus).toHaveBeenCalledWith(
      tx,
      5,
      'draft',
      expect.objectContaining({ status: 'reported' }),
    );
    expect(repo.insertEvent).not.toHaveBeenCalled();
  });

  describe('transition timestamp rules', () => {
    it('sets reportedAt on first draft -> reported', async () => {
      const { db, tx } = createMockDb();
      const detail = makeDetail({ id: 10, status: 'reported' });
      const repo = {
        findSummaryById: vi
          .fn()
          .mockResolvedValue(makeSummary({ id: 10, status: 'draft', reportedAt: null })),
        findStatusByKey: vi.fn(async (_ex: unknown, key: string) => makeStatus(key)),
        conditionalTransitionStatus: vi.fn().mockResolvedValue(true),
        insertEvent: vi.fn().mockResolvedValue(undefined),
        findDetailById: vi.fn().mockResolvedValue(detail),
      } as unknown as DevTodosAdminRepository;

      const service = new DevTodosAdminService(db, repo, createMockFilesService());
      await service.transition(10, 7, { toStatus: 'reported', note: 'Ready for triage' });

      expect(repo.conditionalTransitionStatus).toHaveBeenCalledWith(
        tx,
        10,
        'draft',
        expect.objectContaining({
          status: 'reported',
          reportedAt: expect.any(Date),
        }),
      );
      expect(repo.insertEvent).toHaveBeenCalledWith(
        tx,
        expect.objectContaining({
          todoId: 10,
          eventType: 'status_changed',
          fromStatus: 'draft',
          toStatus: 'reported',
          note: 'Ready for triage',
          actorUserId: 7,
        }),
      );
    });

    it('preserves existing reportedAt on reported -> draft -> reported', async () => {
      const { db, tx } = createMockDb();
      const originalReportedAt = '2026-11-20T08:00:00.000Z';
      const detail = makeDetail({
        id: 10,
        status: 'reported',
        reportedAt: originalReportedAt,
      });
      const repo = {
        findSummaryById: vi
          .fn()
          .mockResolvedValue(
            makeSummary({ id: 10, status: 'draft', reportedAt: originalReportedAt }),
          ),
        findStatusByKey: vi.fn(async (_ex: unknown, key: string) => makeStatus(key)),
        conditionalTransitionStatus: vi.fn().mockResolvedValue(true),
        insertEvent: vi.fn().mockResolvedValue(undefined),
        findDetailById: vi.fn().mockResolvedValue(detail),
      } as unknown as DevTodosAdminRepository;

      const service = new DevTodosAdminService(db, repo, createMockFilesService());
      await service.transition(10, 7, { toStatus: 'reported' });

      const patchArg = vi.mocked(repo.conditionalTransitionStatus).mock.calls[0]?.[3];
      expect(tx).toBeDefined();
      expect(patchArg).toMatchObject({ status: 'reported' });
      expect(patchArg?.reportedAt).toBeUndefined();
    });

    it('sets publishedAt on development -> published', async () => {
      const { db, tx } = createMockDb();
      const detail = makeDetail({ id: 10, status: 'published' });
      const repo = {
        findSummaryById: vi
          .fn()
          .mockResolvedValue(
            makeSummary({
              id: 10,
              status: 'development',
              reportedAt: '2026-11-20T08:00:00.000Z',
            }),
          ),
        findStatusByKey: vi.fn(async (_ex: unknown, key: string) => makeStatus(key)),
        conditionalTransitionStatus: vi.fn().mockResolvedValue(true),
        insertEvent: vi.fn().mockResolvedValue(undefined),
        findDetailById: vi.fn().mockResolvedValue(detail),
      } as unknown as DevTodosAdminRepository;

      const service = new DevTodosAdminService(db, repo, createMockFilesService());
      await service.transition(10, 7, { toStatus: 'published' });

      expect(repo.conditionalTransitionStatus).toHaveBeenCalledWith(
        tx,
        10,
        'development',
        expect.objectContaining({
          status: 'published',
          publishedAt: expect.any(Date),
        }),
      );
    });

    it('clears publishedAt = null on published -> development', async () => {
      const { db, tx } = createMockDb();
      const detail = makeDetail({ id: 10, status: 'development', publishedAt: null });
      const repo = {
        findSummaryById: vi
          .fn()
          .mockResolvedValue(
            makeSummary({
              id: 10,
              status: 'published',
              reportedAt: '2026-11-20T08:00:00.000Z',
              publishedAt: '2026-11-25T10:00:00.000Z',
            }),
          ),
        findStatusByKey: vi.fn(async (_ex: unknown, key: string) => makeStatus(key)),
        conditionalTransitionStatus: vi.fn().mockResolvedValue(true),
        insertEvent: vi.fn().mockResolvedValue(undefined),
        findDetailById: vi.fn().mockResolvedValue(detail),
      } as unknown as DevTodosAdminRepository;

      const service = new DevTodosAdminService(db, repo, createMockFilesService());
      await service.transition(10, 7, { toStatus: 'development' });

      expect(repo.conditionalTransitionStatus).toHaveBeenCalledWith(
        tx,
        10,
        'published',
        expect.objectContaining({
          status: 'development',
          publishedAt: null,
        }),
      );
    });
  });

  describe('spawnBug', () => {
    it('throws NOT_FOUND when parent does not exist', async () => {
      const { db, tx } = createMockDb();
      const repo = {
        findSummaryById: vi.fn().mockResolvedValue(null),
        insertTodo: vi.fn(),
        insertEvent: vi.fn(),
      } as unknown as DevTodosAdminRepository;

      const service = new DevTodosAdminService(db, repo, createMockFilesService());

      await expect(
        service.spawnBug(999, 7, { title: 'Regression bug', priority: 'high' }),
      ).rejects.toMatchObject({
        code: ErrorCode.NOT_FOUND,
      } satisfies Partial<AppError>);

      expect(repo.findSummaryById).toHaveBeenCalledWith(tx, 999);
      expect(repo.insertTodo).not.toHaveBeenCalled();
      expect(repo.insertEvent).not.toHaveBeenCalled();
    });

    it('throws CONFLICT when parent.status === draft', async () => {
      const { db, tx } = createMockDb();
      const repo = {
        findSummaryById: vi.fn().mockResolvedValue(makeSummary({ id: 20, status: 'draft' })),
        insertTodo: vi.fn(),
        insertEvent: vi.fn(),
      } as unknown as DevTodosAdminRepository;

      const service = new DevTodosAdminService(db, repo, createMockFilesService());

      await expect(
        service.spawnBug(20, 7, { title: 'Regression bug', priority: 'high' }),
      ).rejects.toMatchObject({
        code: ErrorCode.CONFLICT,
      } satisfies Partial<AppError>);

      expect(repo.findSummaryById).toHaveBeenCalledWith(tx, 20);
      expect(repo.insertTodo).not.toHaveBeenCalled();
      expect(repo.insertEvent).not.toHaveBeenCalled();
    });

    it('creates child bug in reported with parentTodoId and inserts created + bug_spawned events inside one tx', async () => {
      const { db, tx } = createMockDb();
      const childDetail = makeDetail({
        id: 55,
        title: 'Regression bug',
        type: 'bug',
        status: 'reported',
        priority: 'high',
        parentTodoId: 20,
        parent: { id: 20, title: 'Parent feature', type: 'feature', status: 'development' },
      });

      const repo = {
        findSummaryById: vi
          .fn()
          .mockResolvedValue(
            makeSummary({ id: 20, title: 'Parent feature', status: 'development' }),
          ),
        insertTodo: vi.fn().mockResolvedValue({ id: 55 }),
        insertEvent: vi.fn().mockResolvedValue(undefined),
        findDetailById: vi.fn().mockResolvedValue(childDetail),
      } as unknown as DevTodosAdminRepository;

      const service = new DevTodosAdminService(db, repo, createMockFilesService());
      const result = await service.spawnBug(20, 7, {
        title: 'Regression bug',
        description: 'Fails on mobile',
        priority: 'high',
      });

      expect(result).toEqual(childDetail);
      expect(db.transaction).toHaveBeenCalledTimes(1);
      expect(repo.insertTodo).toHaveBeenCalledWith(
        tx,
        expect.objectContaining({
          title: 'Regression bug',
          description: 'Fails on mobile',
          type: 'bug',
          status: 'reported',
          priority: 'high',
          parentTodoId: 20,
          createdByUserId: 7,
          reportedAt: expect.any(Date),
          publishedAt: null,
        }),
      );
      expect(repo.insertEvent).toHaveBeenNthCalledWith(
        1,
        tx,
        expect.objectContaining({
          todoId: 55,
          eventType: 'created',
          toStatus: 'reported',
          relatedTodoId: 20,
          actorUserId: 7,
        }),
      );
      expect(repo.insertEvent).toHaveBeenNthCalledWith(
        2,
        tx,
        expect.objectContaining({
          todoId: 20,
          eventType: 'bug_spawned',
          relatedTodoId: 55,
          actorUserId: 7,
        }),
      );
      expect(repo.findDetailById).toHaveBeenCalledWith(tx, 55);
    });

    it('addComment inserts comment and comment_added event in one transaction', async () => {
      const { db, tx } = createMockDb();
      const detail = makeDetail({
        id: 20,
        comments: [
          {
            id: 1,
            todoId: 20,
            body: 'Check mobile layout',
            authorUserId: 7,
            authorName: 'Admin',
            createdAt: '2026-11-28T12:00:00.000Z',
          },
        ],
      });

      const repo = {
        findSummaryById: vi.fn().mockResolvedValue(makeSummary({ id: 20 })),
        insertComment: vi.fn().mockResolvedValue(undefined),
        insertEvent: vi.fn().mockResolvedValue(undefined),
        findDetailById: vi.fn().mockResolvedValue(detail),
      } as unknown as DevTodosAdminRepository;

      const service = new DevTodosAdminService(db, repo, createMockFilesService());
      const result = await service.addComment(20, 7, { body: 'Check mobile layout' });

      expect(result).toEqual(detail);
      expect(repo.insertComment).toHaveBeenCalledWith(tx, {
        todoId: 20,
        authorUserId: 7,
        body: 'Check mobile layout',
      });
      expect(repo.insertEvent).toHaveBeenCalledWith(
        tx,
        expect.objectContaining({
          todoId: 20,
          eventType: 'comment_added',
          actorUserId: 7,
        }),
      );
    });

    it('addAttachment saves file via FilesService then links attachment and logs event', async () => {
      const { db, tx } = createMockDb();
      const detail = makeDetail({ id: 20 });
      const repo = {
        findSummaryById: vi.fn().mockResolvedValue(makeSummary({ id: 20 })),
        insertAttachment: vi.fn().mockResolvedValue(undefined),
        insertEvent: vi.fn().mockResolvedValue(undefined),
        findDetailById: vi.fn().mockResolvedValue(detail),
      } as unknown as DevTodosAdminRepository;
      const filesService = {
        save: vi.fn().mockResolvedValue({
          id: 99,
          kind: 'ATTACHMENT',
          mime: 'application/pdf',
          sizeBytes: 128,
          sha256: 'abc',
          originalName: 'spec.pdf',
          createdAt: '2026-11-28T12:00:00.000Z',
        }),
        openInternal: vi.fn(),
      } as unknown as FilesService;

      const service = new DevTodosAdminService(db, repo, filesService);
      const actor = { userId: 7, role: 'ADMIN' } as never;
      const result = await service.addAttachment(20, actor, {
        buffer: Buffer.from('%PDF-1.4'),
        originalName: 'spec.pdf',
      });

      expect(result).toEqual(detail);
      expect(filesService.save).toHaveBeenCalledTimes(1);
      expect(repo.insertAttachment).toHaveBeenCalledWith(tx, {
        todoId: 20,
        fileId: 99,
        uploadedByUserId: 7,
      });
      expect(repo.insertEvent).toHaveBeenCalledWith(
        tx,
        expect.objectContaining({
          todoId: 20,
          eventType: 'attachment_added',
          note: 'spec.pdf',
          actorUserId: 7,
        }),
      );
    });
  });
});
