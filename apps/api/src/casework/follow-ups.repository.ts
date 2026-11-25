import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { diagnoses, followUps, interviews } from '../db/schema/index';
import type { OwnerScope } from '../access/scope';
import { ownedBy } from '../access/scope';

@Injectable()
export class FollowUpsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async findOwnedById(
    executor: Executor = this.db,
    scope: OwnerScope,
    id: number,
  ) {
    const [row] = await executor
      .select()
      .from(followUps)
      .where(and(ownedBy(followUps, scope), eq(followUps.id, id), isNull(followUps.archivedAt)));
    return row ?? null;
  }

  async findAccessibleDiagnosis(
    executor: Executor = this.db,
    _scope: OwnerScope,
    diagnosisId: number,
  ) {
    const [row] = await executor
      .select({ id: diagnoses.id })
      .from(diagnoses)
      .where(and(eq(diagnoses.id, diagnosisId), isNull(diagnoses.archivedAt)));
    return row ?? null;
  }

  async getNextNumber(
    executor: Executor = this.db,
    scope: OwnerScope,
  ): Promise<number> {
    const rows = await executor
      .select({ n: sql<number>`coalesce(max(${followUps.number}), 0) + 1` })
      .from(followUps)
      .where(and(eq(followUps.adviserId, scope.adviserId), eq(followUps.schoolYearId, scope.yearId)));
    return rows[0]!.n;
  }

  async insert(
    executor: Executor = this.db,
    values: typeof followUps.$inferInsert,
  ) {
    const [inserted] = await executor.insert(followUps).values(values).returning();
    return inserted!;
  }

  async update(
    executor: Executor = this.db,
    scope: OwnerScope,
    id: number,
    values: Partial<typeof followUps.$inferInsert>,
  ) {
    const [updated] = await executor
      .update(followUps)
      .set(values)
      .where(and(ownedBy(followUps, scope), eq(followUps.id, id), isNull(followUps.archivedAt)))
      .returning();
    return updated ?? null;
  }

  async delete(
    executor: Executor = this.db,
    scope: OwnerScope,
    id: number,
  ): Promise<void> {
    await executor
      .delete(followUps)
      .where(and(ownedBy(followUps, scope), eq(followUps.id, id)));
  }

  async recordActivity(
    executor: Executor = this.db,
    scope: OwnerScope,
    id: number,
    date: string,
  ): Promise<void> {
    await executor
      .update(followUps)
      .set({
        lastActivityOn: sql`greatest(${followUps.lastActivityOn}, ${date}::date)`,
        updatedAt: new Date(),
      })
      .where(and(eq(followUps.id, id), ownedBy(followUps, scope)));
  }

  async linkInterview(
    executor: Executor = this.db,
    scope: OwnerScope,
    followUpId: number,
    interviewId: number,
    target: { studentId?: number; groupId?: number },
  ): Promise<boolean> {
    const conditions = [
      eq(interviews.id, interviewId),
      ownedBy(interviews, scope),
    ];
    if (target.studentId !== undefined) {
      conditions.push(eq(interviews.studentId, target.studentId));
    }
    if (target.groupId !== undefined) {
      conditions.push(eq(interviews.groupId, target.groupId));
    }
    const [linked] = await executor
      .update(interviews)
      .set({ followUpId })
      .where(and(...conditions))
      .returning();
    return Boolean(linked);
  }

  async unlinkInterviews(
    executor: Executor = this.db,
    followUpId: number,
  ): Promise<void> {
    await executor
      .update(interviews)
      .set({ followUpId: null })
      .where(eq(interviews.followUpId, followUpId));
  }
}
