import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  canTransitionDevTodo,
  DEV_TODO_TRANSITIONS,
  ErrorCode,
  type DevTodoCreateInput,
  type DevTodoDetailView,
  type DevTodoListQueryInput,
  type DevTodoListResponse,
  type DevTodoSpawnBugInput,
  type DevTodoTransitionInput,
  type DevTodoUpdateInput,
} from '@oriachad/shared';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import {
  DevTodosAdminRepository,
  type TransitionDevTodoPatch,
  type UpdateDevTodoPatch,
} from './dev-todos.repository';

@Injectable()
export class DevTodosAdminService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly repo: DevTodosAdminRepository,
  ) {}

  async list(query: DevTodoListQueryInput): Promise<DevTodoListResponse> {
    const [{ items, total }, countsByStatus] = await Promise.all([
      this.repo.list(this.db, query),
      this.repo.countByStatus(this.db, {
        type: query.type,
        priority: query.priority,
        search: query.search,
        parentTodoId: query.parentTodoId,
      }),
    ]);

    return { items, total, countsByStatus };
  }

  async getById(id: number): Promise<DevTodoDetailView> {
    const detail = await this.repo.findDetailById(this.db, id);
    if (!detail) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }
    return detail;
  }

  async create(actorUserId: number, input: DevTodoCreateInput): Promise<DevTodoDetailView> {
    return this.db.transaction(async (tx) => {
      const now = new Date();
      const status = input.initialStatus;
      const inserted = await this.repo.insertTodo(tx, {
        title: input.title,
        description: input.description ?? null,
        type: input.type,
        status,
        priority: input.priority,
        parentTodoId: null,
        createdByUserId: actorUserId,
        reportedAt: status === 'reported' ? now : null,
        publishedAt: null,
      });

      await this.repo.insertEvent(tx, {
        todoId: inserted.id,
        eventType: 'created',
        toStatus: status,
        actorUserId,
      });

      const detail = await this.repo.findDetailById(tx, inserted.id);
      if (!detail) {
        throw new AppError(ErrorCode.UNKNOWN);
      }
      return detail;
    });
  }

  async update(id: number, input: DevTodoUpdateInput): Promise<DevTodoDetailView> {
    const existing = await this.repo.findSummaryById(this.db, id);
    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const patch: UpdateDevTodoPatch = { updatedAt: new Date() };
    if (input.title !== undefined) patch.title = input.title;
    if (input.description !== undefined) patch.description = input.description ?? null;
    if (input.type !== undefined) patch.type = input.type;
    if (input.priority !== undefined) patch.priority = input.priority;

    const updated = await this.repo.updateFields(this.db, id, patch);
    if (!updated) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const detail = await this.repo.findDetailById(this.db, id);
    if (!detail) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }
    return detail;
  }

  async transition(
    id: number,
    actorUserId: number,
    input: DevTodoTransitionInput,
  ): Promise<DevTodoDetailView> {
    return this.db.transaction(async (tx) => {
      const existing = await this.repo.findSummaryById(tx, id);
      if (!existing) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }

      if (!canTransitionDevTodo(existing.status, input.toStatus)) {
        throw new AppError(ErrorCode.CONFLICT, {
          expected: DEV_TODO_TRANSITIONS[existing.status],
          detected: input.toStatus,
        });
      }

      const now = new Date();
      const patch: TransitionDevTodoPatch = {
        status: input.toStatus,
        updatedAt: now,
      };
      if (input.toStatus === 'reported' && existing.reportedAt === null) {
        patch.reportedAt = now;
      }
      if (input.toStatus === 'published') {
        patch.publishedAt = now;
      } else if (existing.status === 'published' && input.toStatus === 'development') {
        patch.publishedAt = null;
      }

      const transitioned = await this.repo.conditionalTransitionStatus(
        tx,
        id,
        existing.status,
        patch,
      );
      if (!transitioned) {
        throw new AppError(ErrorCode.CONFLICT);
      }

      await this.repo.insertEvent(tx, {
        todoId: id,
        eventType: 'status_changed',
        fromStatus: existing.status,
        toStatus: input.toStatus,
        note: input.note ?? null,
        actorUserId,
      });

      const detail = await this.repo.findDetailById(tx, id);
      if (!detail) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }
      return detail;
    });
  }

  async spawnBug(
    parentId: number,
    actorUserId: number,
    input: DevTodoSpawnBugInput,
  ): Promise<DevTodoDetailView> {
    return this.db.transaction(async (tx) => {
      const parent = await this.repo.findSummaryById(tx, parentId);
      if (!parent) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }
      if (parent.status === 'draft') {
        throw new AppError(ErrorCode.CONFLICT, { detected: parent.status });
      }

      const now = new Date();
      const child = await this.repo.insertTodo(tx, {
        title: input.title,
        description: input.description ?? null,
        type: 'bug',
        status: 'reported',
        priority: input.priority,
        parentTodoId: parentId,
        createdByUserId: actorUserId,
        reportedAt: now,
        publishedAt: null,
      });

      await this.repo.insertEvent(tx, {
        todoId: child.id,
        eventType: 'created',
        toStatus: 'reported',
        relatedTodoId: parentId,
        actorUserId,
      });

      await this.repo.insertEvent(tx, {
        todoId: parentId,
        eventType: 'bug_spawned',
        relatedTodoId: child.id,
        actorUserId,
      });

      const detail = await this.repo.findDetailById(tx, child.id);
      if (!detail) {
        throw new AppError(ErrorCode.UNKNOWN);
      }
      return detail;
    });
  }

  async remove(id: number): Promise<void> {
    const deleted = await this.repo.deleteById(this.db, id);
    if (!deleted) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }
  }
}
