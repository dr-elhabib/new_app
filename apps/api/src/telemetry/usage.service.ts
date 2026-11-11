import { Inject, Injectable, Logger } from '@nestjs/common';
import type { UsageEvent } from '@oriachad/shared';
import { and, desc, gte, lte, sql } from 'drizzle-orm';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { usageEvents } from '../db/schema/index';

export interface UsageSummaryRow {
  event: string;
  day: string;
  count: number;
}

@Injectable()
export class UsageService {
  private readonly logger = new Logger('UsageService');

  constructor(@Inject(DB) private readonly db: Database) {}

  /**
   * Fire-and-forget usage event recording. Errors are caught and logged, never failing the caller.
   */
  record(
    event: UsageEvent,
    userId?: number,
    meta?: Record<string, unknown>,
  ): void {
    Promise.resolve()
      .then(async () => {
        await this.db.insert(usageEvents).values({
          event,
          userId: userId ?? null,
          meta: meta ?? {},
        });
      })
      .catch((err) => {
        this.logger.warn(`Failed to record usage event ${event}: ${err?.message ?? err}`);
      });
  }

  async getDailyUsage(from: string, to: string): Promise<UsageSummaryRow[]> {
    const fromDate = new Date(`${from}T00:00:00.000Z`);
    const toDate = new Date(`${to}T23:59:59.999Z`);

    const rows = await this.db
      .select({
        event: usageEvents.event,
        day: sql<string>`to_char(${usageEvents.at}, 'YYYY-MM-DD')`,
        count: sql<number>`count(*)::int`,
      })
      .from(usageEvents)
      .where(and(gte(usageEvents.at, fromDate), lte(usageEvents.at, toDate)))
      .groupBy(usageEvents.event, sql`to_char(${usageEvents.at}, 'YYYY-MM-DD')`)
      .orderBy(desc(sql`to_char(${usageEvents.at}, 'YYYY-MM-DD')`));

    return rows;
  }
}
