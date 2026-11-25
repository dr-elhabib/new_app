import { Inject, Injectable } from '@nestjs/common';
import {
  AccountStatus,
  type MemberDetailView,
  type MemberRow,
  type MembersFilterInput,
  UserRole,
} from '@oriachad/shared';
import { and, asc, count, desc, eq, ilike, inArray, or } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { auditLog, establishments, subscriptions, users } from '../db/schema/index';

export type UserRow = typeof users.$inferSelect;

@Injectable()
export class MembersRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async list(
    executor: Executor = this.db,
    filter: MembersFilterInput,
  ): Promise<{ items: MemberRow[]; total: number }> {
    const conditions = [eq(users.role, UserRole.ADVISER)];
    if (filter.status && filter.status !== 'ALL') conditions.push(eq(users.status, filter.status));
    if (filter.wilaya) conditions.push(eq(establishments.wilaya, filter.wilaya));
    if (filter.schoolType) conditions.push(eq(users.schoolType, filter.schoolType));
    if (filter.q?.trim()) {
      const qTerm = `%${filter.q.trim()}%`;
      conditions.push(
        or(
          ilike(users.fullName, qTerm),
          ilike(users.email, qTerm),
          ilike(users.phone, qTerm),
          ilike(establishments.name, qTerm),
          ilike(establishments.wilaya, qTerm),
        )!,
      );
    }

    const whereClause = and(...conditions);
    const sortOrderFn = filter.sortOrder === 'asc' ? asc : desc;
    let orderClause = [desc(users.createdAt)];
    if (filter.sortBy === 'fullName') orderClause = [sortOrderFn(users.fullName)];
    else if (filter.sortBy === 'email') orderClause = [sortOrderFn(users.email)];
    else if (filter.sortBy === 'phone') orderClause = [sortOrderFn(users.phone)];
    else if (filter.sortBy === 'establishmentName') orderClause = [sortOrderFn(establishments.name)];
    else if (filter.sortBy === 'wilaya') orderClause = [sortOrderFn(establishments.wilaya)];
    else if (filter.sortBy === 'status') orderClause = [sortOrderFn(users.status)];
    else if (filter.sortBy === 'createdAt') orderClause = [sortOrderFn(users.createdAt)];
    else if (filter.sortBy === 'id') orderClause = [sortOrderFn(users.id)];

    const offset = (filter.page - 1) * filter.pageSize;

    const [[countRow], rows] = await Promise.all([
      executor
        .select({ count: count() })
        .from(users)
        .leftJoin(establishments, eq(users.establishmentId, establishments.id))
        .where(whereClause),
      executor
        .select({
          id: users.id,
          fullName: users.fullName,
          email: users.email,
          phone: users.phone,
          schoolType: users.schoolType,
          establishmentName: establishments.name,
          wilaya: establishments.wilaya,
          status: users.status,
          createdAt: users.createdAt,
          attestationFileId: users.attestationFileId,
          canEditPastYears: users.canEditPastYears,
        })
        .from(users)
        .leftJoin(establishments, eq(users.establishmentId, establishments.id))
        .where(whereClause)
        .orderBy(...orderClause)
        .limit(filter.pageSize)
        .offset(offset),
    ]);

    return {
      items: rows.map((r) => ({
        id: r.id,
        fullName: r.fullName,
        email: r.email,
        phone: r.phone,
        schoolType: r.schoolType,
        establishmentName: r.establishmentName ?? '',
        wilaya: r.wilaya ?? '',
        status: r.status,
        createdAt: r.createdAt.toISOString(),
        attestationFileId: r.attestationFileId,
        canEditPastYears: r.canEditPastYears ?? false,
      })),
      total: Number(countRow?.count ?? 0),
    };
  }

  async findById(executor: Executor = this.db, id: number): Promise<UserRow | null> {
    const [user] = await executor.select().from(users).where(eq(users.id, id)).limit(1);
    return user ?? null;
  }

  async findDetailById(executor: Executor = this.db, id: number): Promise<MemberDetailView | null> {
    const [[row], [sub]] = await Promise.all([
      executor
        .select({
          id: users.id,
          fullName: users.fullName,
          email: users.email,
          phone: users.phone,
          role: users.role,
          schoolType: users.schoolType,
          status: users.status,
          emailVerifiedAt: users.emailVerifiedAt,
          attestationFileId: users.attestationFileId,
          rejectionReason: users.rejectionReason,
          canEditPastYears: users.canEditPastYears,
          createdAt: users.createdAt,
          updatedAt: users.updatedAt,
          estId: establishments.id,
          estName: establishments.name,
          estWilaya: establishments.wilaya,
          estCommune: establishments.commune,
          estMinistryCode: establishments.ministryCode,
          estSchoolType: establishments.schoolType,
        })
        .from(users)
        .leftJoin(establishments, eq(users.establishmentId, establishments.id))
        .where(eq(users.id, id))
        .limit(1),
      executor
        .select({
          id: subscriptions.id,
          plan: subscriptions.plan,
          startsOn: subscriptions.startsOn,
          endsOn: subscriptions.endsOn,
        })
        .from(subscriptions)
        .where(eq(subscriptions.userId, id))
        .orderBy(desc(subscriptions.endsOn))
        .limit(1),
    ]);

    if (!row) return null;

    return {
      id: row.id,
      fullName: row.fullName,
      email: row.email,
      phone: row.phone,
      role: row.role,
      schoolType: row.schoolType,
      establishmentName: row.estName ?? '',
      wilaya: row.estWilaya ?? '',
      status: row.status,
      emailVerifiedAt: row.emailVerifiedAt ? row.emailVerifiedAt.toISOString() : null,
      attestationFileId: row.attestationFileId,
      rejectionReason: row.rejectionReason,
      canEditPastYears: row.canEditPastYears ?? false,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      establishment:
        row.estId !== null && row.estName !== null && row.estWilaya !== null && row.estCommune !== null && row.estSchoolType !== null
          ? {
              id: row.estId,
              name: row.estName,
              wilaya: row.estWilaya,
              commune: row.estCommune,
              ministryCode: row.estMinistryCode,
              schoolType: row.estSchoolType,
            }
          : null,
      subscription: sub
        ? {
            id: sub.id,
            plan: sub.plan,
            startsOn: sub.startsOn,
            endsOn: sub.endsOn,
          }
        : null,
    };
  }

  async findPendingByIds(executor: Executor = this.db, userIds: number[]): Promise<UserRow[]> {
    if (userIds.length === 0) return [];
    return executor
      .select()
      .from(users)
      .where(and(inArray(users.id, userIds), eq(users.status, AccountStatus.PENDING)));
  }

  async updateStatusByIds(
    executor: Executor,
    userIds: number[],
    status: AccountStatus,
  ): Promise<void> {
    if (userIds.length === 0) return;
    await executor.update(users).set({ status }).where(inArray(users.id, userIds));
  }

  async updateUser(
    executor: Executor,
    id: number,
    values: Partial<typeof users.$inferInsert>,
  ): Promise<void> {
    await executor.update(users).set(values).where(eq(users.id, id));
  }

  async recordAuditBatch(
    executor: Executor,
    entries: Array<typeof auditLog.$inferInsert>,
  ): Promise<void> {
    if (entries.length === 0) return;
    await executor.insert(auditLog).values(entries);
  }
}
