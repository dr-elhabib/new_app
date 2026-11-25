import { Inject, Injectable } from '@nestjs/common';
import { type AuditLogFilterInput, type AuditLogListResponse } from '@oriachad/shared';
import { and, count, desc, eq, ilike, or } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { auditLog, users } from '../db/schema/index';

export type AuditEntryInput = typeof auditLog.$inferInsert;

@Injectable()
export class AuditRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async insert(executor: Executor = this.db, entry: AuditEntryInput): Promise<void> {
    await executor.insert(auditLog).values(entry);
  }

  async insertBatch(executor: Executor = this.db, entries: AuditEntryInput[]): Promise<void> {
    if (entries.length === 0) return;
    await executor.insert(auditLog).values(entries);
  }

  async list(
    executor: Executor = this.db,
    filter: AuditLogFilterInput,
  ): Promise<AuditLogListResponse> {
    const conditions = [];
    if (filter.action) conditions.push(eq(auditLog.action, filter.action));
    if (filter.targetType) conditions.push(eq(auditLog.targetType, filter.targetType));
    if (filter.actorUserId) conditions.push(eq(auditLog.actorUserId, filter.actorUserId));
    if (filter.q?.trim()) {
      const term = `%${filter.q.trim()}%`;
      conditions.push(
        or(
          ilike(auditLog.action, term),
          ilike(auditLog.targetType, term),
          ilike(auditLog.targetId, term),
          ilike(users.fullName, term),
          ilike(users.email, term),
        )!,
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (filter.page - 1) * filter.pageSize;

    const [[countRow], rows] = await Promise.all([
      executor
        .select({ count: count() })
        .from(auditLog)
        .leftJoin(users, eq(auditLog.actorUserId, users.id))
        .where(whereClause),
      executor
        .select({
          id: auditLog.id,
          actorUserId: auditLog.actorUserId,
          actorName: users.fullName,
          actorEmail: users.email,
          action: auditLog.action,
          targetType: auditLog.targetType,
          targetId: auditLog.targetId,
          meta: auditLog.meta,
          at: auditLog.at,
        })
        .from(auditLog)
        .leftJoin(users, eq(auditLog.actorUserId, users.id))
        .where(whereClause)
        .orderBy(desc(auditLog.at), desc(auditLog.id))
        .limit(filter.pageSize)
        .offset(offset),
    ]);

    return {
      items: rows.map((r) => ({
        id: r.id,
        actorUserId: r.actorUserId,
        actorName: r.actorName ?? null,
        actorEmail: r.actorEmail ?? null,
        action: r.action,
        targetType: r.targetType,
        targetId: r.targetId,
        meta: r.meta,
        at: r.at.toISOString(),
      })),
      total: Number(countRow?.count ?? 0),
    };
  }
}
