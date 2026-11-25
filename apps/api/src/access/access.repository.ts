import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, lt } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { schoolYears, users } from '../db/schema/index';

@Injectable()
export class AccessRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  listYearStarts(executor: Executor = this.db) {
    return executor
      .select({
        id: schoolYears.id,
        startsOn: schoolYears.startsOn,
        published: schoolYears.published,
      })
      .from(schoolYears);
  }

  async findYearOrder(executor: Executor = this.db, id: number): Promise<number | null> {
    const [row] = await executor
      .select({ order: schoolYears.order })
      .from(schoolYears)
      .where(eq(schoolYears.id, id))
      .limit(1);
    return row?.order ?? null;
  }

  async findPreviousPublishedYearId(
    executor: Executor = this.db,
    beforeOrder: number,
  ): Promise<number | null> {
    const [row] = await executor
      .select({ id: schoolYears.id })
      .from(schoolYears)
      .where(and(eq(schoolYears.published, true), lt(schoolYears.order, beforeOrder)))
      .orderBy(desc(schoolYears.order))
      .limit(1);
    return row?.id ?? null;
  }

  async findYearPublished(executor: Executor = this.db, id: number) {
    const [row] = await executor
      .select({ id: schoolYears.id, published: schoolYears.published })
      .from(schoolYears)
      .where(eq(schoolYears.id, id))
      .limit(1);
    return row ?? null;
  }

  async findUserById(executor: Executor = this.db, userId: number) {
    const [user] = await executor.select().from(users).where(eq(users.id, userId)).limit(1);
    return user ?? null;
  }
}
