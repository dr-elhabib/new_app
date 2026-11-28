import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  type AuthPrincipal,
  canTransitionDevTodo,
  DEV_TODO_TRANSITIONS,
  ErrorCode,
  FileKind,
  type StoredFile,
  type DevTodoCommentCreateInput,
  type DevTodoCreateInput,
  type DevTodoDetailView,
  type DevTodoListQueryInput,
  type DevTodoListResponse,
  type DevTodoSpawnBugInput,
  type DevTodoTransitionInput,
  type DevTodoUpdateInput,
} from '@oriachad/shared';
import type { Readable } from 'node:stream';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { type FileUploadInput, FilesService } from '../files/files.service';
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
    private readonly filesService: FilesService,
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

  async addComment(
    id: number,
    actorUserId: number,
    input: DevTodoCommentCreateInput,
  ): Promise<DevTodoDetailView> {
    return this.db.transaction(async (tx) => {
      const existing = await this.repo.findSummaryById(tx, id);
      if (!existing) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }

      await this.repo.insertComment(tx, {
        todoId: id,
        authorUserId: actorUserId,
        body: input.body,
      });

      await this.repo.insertEvent(tx, {
        todoId: id,
        eventType: 'comment_added',
        note: input.body.length > 160 ? `${input.body.slice(0, 157)}…` : input.body,
        actorUserId,
      });

      const detail = await this.repo.findDetailById(tx, id);
      if (!detail) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }
      return detail;
    });
  }

  async removeComment(id: number, commentId: number): Promise<DevTodoDetailView> {
    return this.db.transaction(async (tx) => {
      const existing = await this.repo.findSummaryById(tx, id);
      if (!existing) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }

      const deleted = await this.repo.deleteComment(tx, id, commentId);
      if (!deleted) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }

      const detail = await this.repo.findDetailById(tx, id);
      if (!detail) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }
      return detail;
    });
  }

  async addAttachment(
    id: number,
    actor: AuthPrincipal,
    upload: FileUploadInput,
  ): Promise<DevTodoDetailView> {
    const existing = await this.repo.findSummaryById(this.db, id);
    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const stored = await this.filesService.save(actor, FileKind.ATTACHMENT, upload);

    return this.db.transaction(async (tx) => {
      await this.repo.insertAttachment(tx, {
        todoId: id,
        fileId: stored.id,
        uploadedByUserId: actor.userId,
      });

      await this.repo.insertEvent(tx, {
        todoId: id,
        eventType: 'attachment_added',
        note: stored.originalName,
        actorUserId: actor.userId,
      });

      const detail = await this.repo.findDetailById(tx, id);
      if (!detail) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }
      return detail;
    });
  }

  async openAttachment(
    id: number,
    attachmentId: number,
  ): Promise<{ meta: StoredFile; stream: Readable }> {
    const attachment = await this.repo.findAttachmentById(this.db, id, attachmentId);
    if (!attachment) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }
    return this.filesService.openInternal(attachment.fileId);
  }

  async removeAttachment(id: number, attachmentId: number): Promise<DevTodoDetailView> {
    return this.db.transaction(async (tx) => {
      const existing = await this.repo.findSummaryById(tx, id);
      if (!existing) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }

      const deleted = await this.repo.deleteAttachment(tx, id, attachmentId);
      if (!deleted) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }

      const detail = await this.repo.findDetailById(tx, id);
      if (!detail) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }
      return detail;
    });
  }
}
