import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import {
  SubscriptionPlan,
  SubscriptionState,
  type SubscriptionView,
  todayInAlgiers,
} from '@oriachad/shared';
import { desc, eq } from 'drizzle-orm';
import { SchoolYearService } from '../access/school-year.service';
import { AppEvents } from '../common/events.service';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { auditLog, schoolYears, subscriptions } from '../db/schema/index';
import type { CreateSubscriptionInput } from '@oriachad/shared';

@Injectable()
export class SubscriptionsService implements OnModuleInit {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly events: AppEvents,
    private readonly years: SchoolYearService,
  ) {}

  onModuleInit(): void {
    this.events.on('member.activated', async ({ userId }: { userId: number }) => {
      try {
        await this.grantTrial(userId);
      } catch (err) {
        // Log error without blocking event chain
        console.error(`Failed to grant trial to user ${userId}:`, err);
      }
    });
  }

  async grantTrial(userId: number): Promise<void> {
    const today = todayInAlgiers();
    let endsOn = `${new Date().getFullYear()}-06-30`;

    const currentYearId = await this.years.currentYearId();
    if (currentYearId) {
      const [year] = await this.db
        .select()
        .from(schoolYears)
        .where(eq(schoolYears.id, currentYearId))
        .limit(1);
      if (year?.endsOn) {
        endsOn = year.endsOn;
      }
    }

    await this.db.insert(subscriptions).values({
      userId,
      plan: SubscriptionPlan.TRIAL,
      startsOn: today,
      endsOn,
    });
  }

  async statusOf(userId: number, today = todayInAlgiers()): Promise<SubscriptionView | null> {
    const [row] = await this.db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, userId))
      .orderBy(desc(subscriptions.endsOn))
      .limit(1);

    if (!row) return null;

    const todayDate = new Date(today + 'T00:00:00Z');
    const endsOnDate = new Date(row.endsOn + 'T00:00:00Z');
    const diffMs = endsOnDate.getTime() - todayDate.getTime();
    const daysLeft = Math.round(diffMs / (24 * 60 * 60 * 1000));

    let state: SubscriptionState = SubscriptionState.ACTIVE;
    if (daysLeft < 0) {
      state = SubscriptionState.EXPIRED;
    } else if (daysLeft <= 15) {
      state = SubscriptionState.EXPIRING;
    }

    return {
      plan: row.plan as SubscriptionPlan,
      endsOn: row.endsOn,
      state,
      daysLeft,
    };
  }

  async grant(actorUserId: number, input: CreateSubscriptionInput): Promise<void> {
    await this.db.insert(subscriptions).values({
      userId: input.userId,
      plan: input.plan,
      startsOn: input.startsOn,
      endsOn: input.endsOn,
    });

    await this.db.insert(auditLog).values({
      actorUserId,
      action: 'SUBSCRIPTION_GRANTED',
      targetType: 'subscription',
      targetId: String(input.userId),
    });
  }
}
