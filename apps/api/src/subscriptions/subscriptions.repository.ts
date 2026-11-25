import { Inject, Injectable } from '@nestjs/common';
import { desc, eq, isNull } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { auditLog, schoolYears, subscriptions, users } from '../db/schema/index';

@Injectable()
export class SubscriptionsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async findYearEndsOn(executor: Executor = this.db, yearId: number): Promise<string | null> {
    const [year] = await executor
      .select({ endsOn: schoolYears.endsOn })
      .from(schoolYears)
      .where(eq(schoolYears.id, yearId))
      .limit(1);
    return year?.endsOn ?? null;
  }

  async insertSubscription(
    executor: Executor,
    values: typeof subscriptions.$inferInsert,
  ): Promise<void> {
    await executor.insert(subscriptions).values(values);
  }

  async findLatestByUserId(executor: Executor = this.db, userId: number) {
    const [row] = await executor
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, userId))
      .orderBy(desc(subscriptions.endsOn))
      .limit(1);
    return row ?? null;
  }

  async recordAudit(executor: Executor, entry: typeof auditLog.$inferInsert): Promise<void> {
    await executor.insert(auditLog).values(entry);
  }

  listPendingReminders(executor: Executor = this.db) {
    return executor.select().from(subscriptions).where(isNull(subscriptions.reminderSentAt));
  }

  async findUserById(executor: Executor = this.db, userId: number) {
    const [user] = await executor.select().from(users).where(eq(users.id, userId)).limit(1);
    return user ?? null;
  }

  async markReminderSent(executor: Executor = this.db, id: number): Promise<void> {
    await executor
      .update(subscriptions)
      .set({ reminderSentAt: new Date() })
      .where(eq(subscriptions.id, id));
  }
}
