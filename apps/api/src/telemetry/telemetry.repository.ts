import { Inject, Injectable } from '@nestjs/common';
import type { UsageEvent } from '@oriachad/shared';
import { and, desc, gte, lte, sql } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { errorEvents, usageEvents } from '../db/schema/index';

export interface UsageSummaryRow {
  event: string;
  day: string;
  count: number;
}

@Injectable()
export class TelemetryRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async insertUsageEvent(
    executor: Executor = this.db,
    event: UsageEvent,
    userId?: number,
    meta?: Record<string, unknown>,
  ): Promise<void> {
    await executor.insert(usageEvents).values({
      event,
      userId: userId ?? null,
      meta: meta ?? {},
    });
  }

  getDailyUsage(
    executor: Executor = this.db,
    fromDate: Date,
    toDate: Date,
  ): Promise<UsageSummaryRow[]> {
    return executor
      .select({
        event: usageEvents.event,
        day: sql<string>`to_char(${usageEvents.at}, 'YYYY-MM-DD')`,
        count: sql<number>`count(*)::int`,
      })
      .from(usageEvents)
      .where(and(gte(usageEvents.at, fromDate), lte(usageEvents.at, toDate)))
      .groupBy(usageEvents.event, sql`to_char(${usageEvents.at}, 'YYYY-MM-DD')`)
      .orderBy(desc(sql`to_char(${usageEvents.at}, 'YYYY-MM-DD')`));
  }

  async insertErrorEvent(
    executor: Executor = this.db,
    values: typeof errorEvents.$inferInsert,
  ): Promise<void> {
    await executor.insert(errorEvents).values(values);
  }

  listErrorEvents(executor: Executor = this.db, limit: number) {
    return executor
      .select()
      .from(errorEvents)
      .orderBy(desc(errorEvents.at))
      .limit(Math.min(limit, 100));
  }
}
