import { Inject, Injectable } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { interviews, users } from '../db/schema/index';
import type { OwnerScope } from '../access/scope';
import { ownedBy } from '../access/scope';

@Injectable()
export class InterviewsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  /**
   * Lock the adviser user row for update to serialize sequential interview numbering
   * within the active Unit of Work (clean-code-backend §9).
   */
  async lockAdviserSequence(executor: Executor = this.db, adviserId: number): Promise<void> {
    await executor
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, adviserId))
      .for('update');
  }

  /**
   * Calculate next sequential number for adviser & school year within the Unit of Work.
   */
  async getNextNumber(
    executor: Executor = this.db,
    adviserId: number,
    schoolYearId: number,
  ): Promise<number> {
    const [maxRow] = await executor
      .select({ maxNumber: sql<number>`coalesce(max(${interviews.number}), 0)` })
      .from(interviews)
      .where(
        and(
          eq(interviews.adviserId, adviserId),
          eq(interviews.schoolYearId, schoolYearId),
        ),
      );
    return Number(maxRow?.maxNumber ?? 0) + 1;
  }

  async findByClientSubmissionId(
    executor: Executor = this.db,
    scope: OwnerScope,
    submissionId: string,
  ) {
    const [row] = await executor
      .select()
      .from(interviews)
      .where(
        and(
          ownedBy(interviews, scope),
          eq(interviews.clientSubmissionId, submissionId),
        ),
      );
    return row ?? null;
  }

  async findOwnedById(
    executor: Executor = this.db,
    scope: OwnerScope,
    id: number,
  ) {
    const [row] = await executor
      .select()
      .from(interviews)
      .where(and(ownedBy(interviews, scope), eq(interviews.id, id)));
    return row ?? null;
  }

  async insert(
    executor: Executor = this.db,
    values: typeof interviews.$inferInsert,
  ) {
    const [inserted] = await executor.insert(interviews).values(values).returning();
    return inserted!;
  }

  async update(
    executor: Executor = this.db,
    scope: OwnerScope,
    id: number,
    values: Partial<typeof interviews.$inferInsert>,
  ) {
    const [updated] = await executor
      .update(interviews)
      .set(values)
      .where(and(ownedBy(interviews, scope), eq(interviews.id, id)))
      .returning();
    return updated ?? null;
  }
}
