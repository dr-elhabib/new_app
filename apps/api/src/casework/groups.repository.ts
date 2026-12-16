import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNotNull, isNull } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { guidanceGroupMembers, guidanceGroups } from '../db/schema/index';
import type { OwnerScope } from '../access/scope';
import { ownedBy } from '../access/scope';

@Injectable()
export class GroupsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async hasActiveGroup(executor: Executor = this.db, scope: OwnerScope): Promise<boolean> {
    const [row] = await executor
      .select({ id: guidanceGroups.id })
      .from(guidanceGroups)
      .where(and(ownedBy(guidanceGroups, scope), isNull(guidanceGroups.archivedAt)))
      .limit(1);
    return Boolean(row);
  }

  async findOwnedById(
    executor: Executor = this.db,
    scope: OwnerScope,
    id: number,
  ) {
    const [row] = await executor
      .select()
      .from(guidanceGroups)
      .where(and(ownedBy(guidanceGroups, scope), eq(guidanceGroups.id, id), isNull(guidanceGroups.archivedAt)));
    return row ?? null;
  }

  async insert(
    executor: Executor = this.db,
    values: typeof guidanceGroups.$inferInsert,
  ) {
    const [inserted] = await executor.insert(guidanceGroups).values(values).returning();
    return inserted!;
  }

  async update(
    executor: Executor = this.db,
    scope: OwnerScope,
    id: number,
    values: Partial<typeof guidanceGroups.$inferInsert>,
  ) {
    const [updated] = await executor
      .update(guidanceGroups)
      .set(values)
      .where(and(ownedBy(guidanceGroups, scope), eq(guidanceGroups.id, id), isNull(guidanceGroups.archivedAt)))
      .returning();
    return updated ?? null;
  }

  async addMembers(
    executor: Executor = this.db,
    groupId: number,
    studentIds: number[],
  ): Promise<void> {
    if (studentIds.length === 0) return;
    await executor
      .insert(guidanceGroupMembers)
      .values(studentIds.map((studentId) => ({ groupId, studentId })))
      .onConflictDoNothing();
  }

  async replaceMembers(
    executor: Executor = this.db,
    groupId: number,
    studentIds: number[],
  ): Promise<void> {
    await executor
      .delete(guidanceGroupMembers)
      .where(eq(guidanceGroupMembers.groupId, groupId));

    if (studentIds.length > 0) {
      await executor.insert(guidanceGroupMembers).values(
        studentIds.map((sid) => ({
          groupId,
          studentId: sid,
        })),
      );
    }
  }

  async findMemberStudentIds(
    executor: Executor = this.db,
    groupId: number,
  ): Promise<number[]> {
    const rows = await executor
      .select({ studentId: guidanceGroupMembers.studentId })
      .from(guidanceGroupMembers)
      .where(eq(guidanceGroupMembers.groupId, groupId));
    return rows.map((r) => r.studentId);
  }

  /** Active guidance groups created from an analysis sourceRef, keyed by `sourceRuleKey`. */
  async findCreatedBySourceRef(
    executor: Executor = this.db,
    scope: OwnerScope,
    sourceRef: string,
  ): Promise<Record<string, number>> {
    const rows = await executor
      .select({ id: guidanceGroups.id, ruleKey: guidanceGroups.sourceRuleKey })
      .from(guidanceGroups)
      .where(
        and(
          ownedBy(guidanceGroups, scope),
          eq(guidanceGroups.sourceRef, sourceRef),
          isNotNull(guidanceGroups.sourceRuleKey),
          isNull(guidanceGroups.archivedAt),
        ),
      );
    const out: Record<string, number> = {};
    for (const r of rows) {
      if (r.ruleKey) out[r.ruleKey] = r.id;
    }
    return out;
  }
}
