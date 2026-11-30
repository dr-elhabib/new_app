import { Injectable } from '@nestjs/common';
import {
  AppError,
  DEV_TODO_STATUSES,
  ErrorCode,
  type DevTodoAttachmentView,
  type DevTodoCommentView,
  type DevTodoDetailView,
  type DevTodoEventType,
  type DevTodoEventView,
  type DevTodoListQueryInput,
  type DevTodoPriority,
  type DevTodoStatus,
  type DevTodoStatusColor,
  type DevTodoStatusView,
  type DevTodoSummaryView,
  type DevTodoType,
} from '@oriachad/shared';
import { and, asc, count, desc, eq, ilike, inArray, or, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { Executor } from '../db/client';
import {
  devTodoAttachments,
  devTodoComments,
  devTodoEvents,
  devTodoStatuses,
  devTodos,
  files,
  users,
} from '../db/schema/index';

const DEFAULT_DEV_TODO_STATUSES: Array<{
  key: string;
  labelAr: string;
  color: DevTodoStatusColor;
  position: number;
  isInitial: boolean;
  isTerminal: boolean;
}> = [
  { key: 'draft', labelAr: 'مسودة', color: 'slate', position: 0, isInitial: true, isTerminal: false },
  { key: 'reported', labelAr: 'مُبلّغ عنه', color: 'amber', position: 1, isInitial: true, isTerminal: false },
  { key: 'processing', labelAr: 'قيد المعالجة', color: 'sky', position: 2, isInitial: false, isTerminal: false },
  { key: 'development', labelAr: 'قيد التطوير', color: 'indigo', position: 3, isInitial: false, isTerminal: false },
  { key: 'published', labelAr: 'منشور', color: 'emerald', position: 4, isInitial: false, isTerminal: true },
];

function toStatusView(r: typeof devTodoStatuses.$inferSelect): DevTodoStatusView {
  return {
    id: r.id,
    key: r.key,
    labelAr: r.labelAr,
    color: r.color,
    position: r.position,
    isInitial: r.isInitial,
    isTerminal: r.isTerminal,
  };
}

export type DevTodoRow = typeof devTodos.$inferSelect;
export type DevTodoEventRow = typeof devTodoEvents.$inferSelect;

export type DevTodoCountFilters = Omit<DevTodoListQueryInput, 'status' | 'limit' | 'offset'>;

export interface InsertDevTodoValues {
  title: string;
  description: string | null;
  type: DevTodoType;
  status: DevTodoStatus;
  priority: DevTodoPriority;
  parentTodoId: number | null;
  createdByUserId: number | null;
  reportedAt: Date | null;
  publishedAt: Date | null;
}

export interface UpdateDevTodoPatch {
  title?: string;
  description?: string | null;
  type?: DevTodoType;
  priority?: DevTodoPriority;
  updatedAt: Date;
}

export interface TransitionDevTodoPatch {
  status: DevTodoStatus;
  reportedAt?: Date | null;
  publishedAt?: Date | null;
  updatedAt: Date;
}

export interface InsertDevTodoEventValues {
  todoId: number;
  eventType: DevTodoEventType;
  fromStatus?: DevTodoStatus | null;
  toStatus?: DevTodoStatus | null;
  relatedTodoId?: number | null;
  note?: string | null;
  actorUserId: number | null;
}

export function toSummaryView(row: DevTodoRow, childBugCount: number): DevTodoSummaryView {
  return {
    id: row.id,
    title: row.title,
    type: row.type,
    status: row.status,
    priority: row.priority,
    parentTodoId: row.parentTodoId,
    childBugCount,
    reportedAt: row.reportedAt ? row.reportedAt.toISOString() : null,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toEventView(
  row: DevTodoEventRow,
  actorName: string | null,
  relatedTodoTitle: string | null,
): DevTodoEventView {
  return {
    id: row.id,
    eventType: row.eventType,
    fromStatus: row.fromStatus,
    toStatus: row.toStatus,
    relatedTodoId: row.relatedTodoId,
    relatedTodoTitle,
    note: row.note,
    actorUserId: row.actorUserId,
    actorName,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toDetailView(
  row: DevTodoRow,
  childBugs: DevTodoSummaryView[],
  parent: DevTodoDetailView['parent'],
  events: DevTodoEventView[],
  comments: DevTodoCommentView[],
  attachments: DevTodoAttachmentView[],
): DevTodoDetailView {
  return {
    ...toSummaryView(row, childBugs.length),
    description: row.description,
    parent,
    childBugs,
    events,
    comments,
    attachments,
  };
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

function buildNonStatusConditions(filters: DevTodoCountFilters): SQL[] {
  const conditions: SQL[] = [];
  if (filters.type) {
    conditions.push(eq(devTodos.type, filters.type));
  }
  if (filters.priority) {
    conditions.push(eq(devTodos.priority, filters.priority));
  }
  if (filters.parentTodoId !== undefined) {
    conditions.push(eq(devTodos.parentTodoId, filters.parentTodoId));
  }
  if (filters.search) {
    const pattern = `%${escapeLike(filters.search)}%`;
    const searchClause = or(ilike(devTodos.title, pattern), ilike(devTodos.description, pattern));
    if (searchClause) {
      conditions.push(searchClause);
    }
  }
  return conditions;
}

@Injectable()
export class DevTodosAdminRepository {
  async list(
    executor: Executor,
    query: DevTodoListQueryInput,
  ): Promise<{ items: DevTodoSummaryView[]; total: number }> {
    const conditions = buildNonStatusConditions(query);
    if (query.status) {
      conditions.push(eq(devTodos.status, query.status));
    }
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [totalRow] = await executor
      .select({ value: count() })
      .from(devTodos)
      .where(whereClause);

    const rows = await executor
      .select()
      .from(devTodos)
      .where(whereClause)
      .orderBy(desc(devTodos.updatedAt), desc(devTodos.id))
      .limit(query.limit)
      .offset(query.offset);

    const childCounts = await this.getChildBugCounts(
      executor,
      rows.map((r) => r.id),
    );

    return {
      items: rows.map((row) => toSummaryView(row, childCounts.get(row.id) ?? 0)),
      total: Number(totalRow?.value ?? 0),
    };
  }

  async countByStatus(
    executor: Executor,
    filters: DevTodoCountFilters,
    statusKeys: readonly string[] = DEV_TODO_STATUSES,
  ): Promise<Record<string, number>> {
    const conditions = buildNonStatusConditions(filters);
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const rows = await executor
      .select({
        status: devTodos.status,
        cnt: count(),
      })
      .from(devTodos)
      .where(whereClause)
      .groupBy(devTodos.status);

    const counts: Record<string, number> = {};
    for (const status of statusKeys) {
      counts[status] = 0;
    }
    for (const row of rows) {
      counts[row.status] = Number(row.cnt);
    }

    return counts;
  }

  async ensureDefaultStatuses(executor: Executor): Promise<void> {
    const [existing] = await executor.select({ id: devTodoStatuses.id }).from(devTodoStatuses).limit(1);
    if (existing) return;
    await executor.insert(devTodoStatuses).values(DEFAULT_DEV_TODO_STATUSES).onConflictDoNothing();
  }

  async listStatuses(executor: Executor): Promise<DevTodoStatusView[]> {
    await this.ensureDefaultStatuses(executor);
    const rows = await executor
      .select()
      .from(devTodoStatuses)
      .orderBy(asc(devTodoStatuses.position), asc(devTodoStatuses.id));
    return rows.map(toStatusView);
  }

  async findStatusById(executor: Executor, id: number): Promise<DevTodoStatusView | null> {
    await this.ensureDefaultStatuses(executor);
    const [row] = await executor
      .select()
      .from(devTodoStatuses)
      .where(eq(devTodoStatuses.id, id))
      .limit(1);
    return row ? toStatusView(row) : null;
  }

  async findStatusByKey(executor: Executor, key: string): Promise<DevTodoStatusView | null> {
    await this.ensureDefaultStatuses(executor);
    const [row] = await executor
      .select()
      .from(devTodoStatuses)
      .where(eq(devTodoStatuses.key, key))
      .limit(1);
    return row ? toStatusView(row) : null;
  }

  async insertStatus(
    executor: Executor,
    values: typeof devTodoStatuses.$inferInsert,
  ): Promise<DevTodoStatusView> {
    const [created] = await executor.insert(devTodoStatuses).values(values).returning();
    return toStatusView(created!);
  }

  async updateStatus(
    executor: Executor,
    id: number,
    values: Partial<typeof devTodoStatuses.$inferInsert>,
  ): Promise<DevTodoStatusView | null> {
    const [updated] = await executor
      .update(devTodoStatuses)
      .set(values)
      .where(eq(devTodoStatuses.id, id))
      .returning();
    return updated ? toStatusView(updated) : null;
  }

  async deleteStatus(executor: Executor, id: number): Promise<boolean> {
    const deleted = await executor
      .delete(devTodoStatuses)
      .where(eq(devTodoStatuses.id, id))
      .returning();
    return deleted.length > 0;
  }

  async countTodosByStatusKey(executor: Executor, key: string): Promise<number> {
    const [row] = await executor
      .select({ cnt: count() })
      .from(devTodos)
      .where(eq(devTodos.status, key));
    return Number(row?.cnt ?? 0);
  }

  async findSummaryById(executor: Executor, id: number): Promise<DevTodoSummaryView | null> {
    const [row] = await executor.select().from(devTodos).where(eq(devTodos.id, id)).limit(1);
    if (!row) {
      return null;
    }

    const [cntRow] = await executor
      .select({ cnt: count() })
      .from(devTodos)
      .where(eq(devTodos.parentTodoId, id));

    return toSummaryView(row, Number(cntRow?.cnt ?? 0));
  }

  async findDetailById(executor: Executor, id: number): Promise<DevTodoDetailView | null> {
    const [row] = await executor.select().from(devTodos).where(eq(devTodos.id, id)).limit(1);
    if (!row) {
      return null;
    }

    let parent: DevTodoDetailView['parent'] = null;
    if (row.parentTodoId !== null) {
      const [parentRow] = await executor
        .select({
          id: devTodos.id,
          title: devTodos.title,
          type: devTodos.type,
          status: devTodos.status,
        })
        .from(devTodos)
        .where(eq(devTodos.id, row.parentTodoId))
        .limit(1);
      parent = parentRow ?? null;
    }

    const childRows = await executor
      .select()
      .from(devTodos)
      .where(eq(devTodos.parentTodoId, id))
      .orderBy(desc(devTodos.createdAt), desc(devTodos.id));

    const grandChildCounts = await this.getChildBugCounts(
      executor,
      childRows.map((c) => c.id),
    );
    const childBugs = childRows.map((child) =>
      toSummaryView(child, grandChildCounts.get(child.id) ?? 0),
    );

    const relatedTodo = alias(devTodos, 'related_todo');
    const eventRows = await executor
      .select({
        event: devTodoEvents,
        actorName: users.fullName,
        relatedTodoTitle: relatedTodo.title,
      })
      .from(devTodoEvents)
      .leftJoin(users, eq(users.id, devTodoEvents.actorUserId))
      .leftJoin(relatedTodo, eq(relatedTodo.id, devTodoEvents.relatedTodoId))
      .where(eq(devTodoEvents.todoId, id))
      .orderBy(asc(devTodoEvents.createdAt), asc(devTodoEvents.id));

    const events = eventRows.map((r) =>
      toEventView(r.event, r.actorName ?? null, r.relatedTodoTitle ?? null),
    );

    const commentRows = await executor
      .select({
        comment: devTodoComments,
        authorName: users.fullName,
      })
      .from(devTodoComments)
      .leftJoin(users, eq(users.id, devTodoComments.authorUserId))
      .where(eq(devTodoComments.todoId, id))
      .orderBy(asc(devTodoComments.createdAt), asc(devTodoComments.id));

    const comments: DevTodoCommentView[] = commentRows.map((r) => ({
      id: r.comment.id,
      todoId: r.comment.todoId,
      body: r.comment.body,
      authorUserId: r.comment.authorUserId,
      authorName: r.authorName ?? null,
      createdAt: r.comment.createdAt.toISOString(),
    }));

    const attachmentRows = await executor
      .select({
        attachment: devTodoAttachments,
        originalName: files.originalName,
        mime: files.mime,
        sizeBytes: files.sizeBytes,
        uploadedByName: users.fullName,
      })
      .from(devTodoAttachments)
      .innerJoin(files, eq(files.id, devTodoAttachments.fileId))
      .leftJoin(users, eq(users.id, devTodoAttachments.uploadedByUserId))
      .where(eq(devTodoAttachments.todoId, id))
      .orderBy(desc(devTodoAttachments.createdAt), desc(devTodoAttachments.id));

    const attachments: DevTodoAttachmentView[] = attachmentRows.map((r) => ({
      id: r.attachment.id,
      todoId: r.attachment.todoId,
      fileId: r.attachment.fileId,
      originalName: r.originalName,
      mime: r.mime,
      sizeBytes: r.sizeBytes,
      uploadedByUserId: r.attachment.uploadedByUserId,
      uploadedByName: r.uploadedByName ?? null,
      createdAt: r.attachment.createdAt.toISOString(),
    }));

    return toDetailView(row, childBugs, parent, events, comments, attachments);
  }

  async insertTodo(executor: Executor, values: InsertDevTodoValues): Promise<DevTodoRow> {
    const [inserted] = await executor
      .insert(devTodos)
      .values({
        title: values.title,
        description: values.description,
        type: values.type,
        status: values.status,
        priority: values.priority,
        parentTodoId: values.parentTodoId,
        createdByUserId: values.createdByUserId,
        reportedAt: values.reportedAt,
        publishedAt: values.publishedAt,
      })
      .returning();

    if (!inserted) {
      throw new AppError(ErrorCode.UNKNOWN);
    }
    return inserted;
  }

  async updateFields(
    executor: Executor,
    id: number,
    patch: UpdateDevTodoPatch,
  ): Promise<boolean> {
    const setPayload: Partial<typeof devTodos.$inferInsert> = {
      updatedAt: patch.updatedAt,
    };
    if (patch.title !== undefined) setPayload.title = patch.title;
    if (patch.description !== undefined) setPayload.description = patch.description;
    if (patch.type !== undefined) setPayload.type = patch.type;
    if (patch.priority !== undefined) setPayload.priority = patch.priority;

    const updated = await executor
      .update(devTodos)
      .set(setPayload)
      .where(eq(devTodos.id, id))
      .returning();

    return updated.length > 0;
  }

  async conditionalTransitionStatus(
    executor: Executor,
    id: number,
    expectedStatus: DevTodoStatus,
    patch: TransitionDevTodoPatch,
  ): Promise<boolean> {
    const setPayload: Partial<typeof devTodos.$inferInsert> = {
      status: patch.status,
      updatedAt: patch.updatedAt,
    };
    if (patch.reportedAt !== undefined) setPayload.reportedAt = patch.reportedAt;
    if (patch.publishedAt !== undefined) setPayload.publishedAt = patch.publishedAt;

    const updated = await executor
      .update(devTodos)
      .set(setPayload)
      .where(and(eq(devTodos.id, id), eq(devTodos.status, expectedStatus)))
      .returning();

    return updated.length > 0;
  }

  async insertEvent(executor: Executor, values: InsertDevTodoEventValues): Promise<void> {
    await executor.insert(devTodoEvents).values({
      todoId: values.todoId,
      eventType: values.eventType,
      fromStatus: values.fromStatus ?? null,
      toStatus: values.toStatus ?? null,
      relatedTodoId: values.relatedTodoId ?? null,
      note: values.note ?? null,
      actorUserId: values.actorUserId,
    });
  }

  async insertComment(
    executor: Executor,
    values: { todoId: number; authorUserId: number; body: string },
  ): Promise<void> {
    await executor.insert(devTodoComments).values({
      todoId: values.todoId,
      authorUserId: values.authorUserId,
      body: values.body,
    });
  }

  async deleteComment(executor: Executor, todoId: number, commentId: number): Promise<boolean> {
    const deleted = await executor
      .delete(devTodoComments)
      .where(and(eq(devTodoComments.id, commentId), eq(devTodoComments.todoId, todoId)))
      .returning();
    return deleted.length > 0;
  }

  async insertAttachment(
    executor: Executor,
    values: { todoId: number; fileId: number; uploadedByUserId: number },
  ): Promise<void> {
    await executor.insert(devTodoAttachments).values({
      todoId: values.todoId,
      fileId: values.fileId,
      uploadedByUserId: values.uploadedByUserId,
    });
  }

  async findAttachmentById(
    executor: Executor,
    todoId: number,
    attachmentId: number,
  ): Promise<{ id: number; fileId: number } | null> {
    const [row] = await executor
      .select({ id: devTodoAttachments.id, fileId: devTodoAttachments.fileId })
      .from(devTodoAttachments)
      .where(and(eq(devTodoAttachments.id, attachmentId), eq(devTodoAttachments.todoId, todoId)))
      .limit(1);
    return row ?? null;
  }

  async deleteAttachment(
    executor: Executor,
    todoId: number,
    attachmentId: number,
  ): Promise<boolean> {
    const deleted = await executor
      .delete(devTodoAttachments)
      .where(and(eq(devTodoAttachments.id, attachmentId), eq(devTodoAttachments.todoId, todoId)))
      .returning();
    return deleted.length > 0;
  }

  async deleteById(executor: Executor, id: number): Promise<boolean> {
    const deleted = await executor
      .delete(devTodos)
      .where(eq(devTodos.id, id))
      .returning();
    return deleted.length > 0;
  }

  private async getChildBugCounts(
    executor: Executor,
    todoIds: number[],
  ): Promise<Map<number, number>> {
    const map = new Map<number, number>();
    if (todoIds.length === 0) {
      return map;
    }

    const rows = await executor
      .select({
        parentTodoId: devTodos.parentTodoId,
        cnt: count(),
      })
      .from(devTodos)
      .where(inArray(devTodos.parentTodoId, todoIds))
      .groupBy(devTodos.parentTodoId);

    for (const row of rows) {
      if (row.parentTodoId !== null) {
        map.set(row.parentTodoId, Number(row.cnt));
      }
    }
    return map;
  }
}
