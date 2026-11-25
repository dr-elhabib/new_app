import { Injectable, type OnModuleInit } from '@nestjs/common';
import {
  type CreateSubscriptionInput,
  SubscriptionPlan,
  SubscriptionState,
  type SubscriptionView,
  todayInAlgiers,
} from '@oriachad/shared';
import { SchoolYearService } from '../access/school-year.service';
import { AppEvents } from '../common/events.service';
import { UnitOfWork } from '../db/unit-of-work';
import { SubscriptionsRepository } from './subscriptions.repository';

@Injectable()
export class SubscriptionsService implements OnModuleInit {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: SubscriptionsRepository,
    private readonly events: AppEvents,
    private readonly years: SchoolYearService,
  ) {}

  onModuleInit(): void {
    this.events.on('member.activated', async ({ userId }: { userId: number }) => {
      try {
        await this.grantTrial(userId);
      } catch (err) {
        console.error(`Failed to grant trial to user ${userId}:`, err);
      }
    });
  }

  async grantTrial(userId: number): Promise<void> {
    const today = todayInAlgiers();
    let endsOn = `${new Date().getFullYear()}-06-30`;

    const currentYearId = await this.years.currentYearId();
    if (currentYearId) {
      const yearEndsOn = await this.repo.findYearEndsOn(this.repo.executor, currentYearId);
      if (yearEndsOn) endsOn = yearEndsOn;
    }

    await this.repo.insertSubscription(this.repo.executor, {
      userId,
      plan: SubscriptionPlan.TRIAL,
      startsOn: today,
      endsOn,
    });
  }

  async statusOf(userId: number, today = todayInAlgiers()): Promise<SubscriptionView | null> {
    const row = await this.repo.findLatestByUserId(this.repo.executor, userId);
    if (!row) return null;

    const todayDate = new Date(today + 'T00:00:00Z');
    const endsOnDate = new Date(row.endsOn + 'T00:00:00Z');
    const daysLeft = Math.round(
      (endsOnDate.getTime() - todayDate.getTime()) / (24 * 60 * 60 * 1000),
    );

    let state: SubscriptionState = SubscriptionState.ACTIVE;
    if (daysLeft < 0) state = SubscriptionState.EXPIRED;
    else if (daysLeft <= 15) state = SubscriptionState.EXPIRING;

    return {
      plan: row.plan as SubscriptionPlan,
      endsOn: row.endsOn,
      state,
      daysLeft,
    };
  }

  async grant(actorUserId: number, input: CreateSubscriptionInput): Promise<void> {
    await this.uow.execute(async (tx) => {
      await this.repo.insertSubscription(tx, {
        userId: input.userId,
        plan: input.plan,
        startsOn: input.startsOn,
        endsOn: input.endsOn,
      });

      await this.repo.recordAudit(tx, {
        actorUserId,
        action: 'SUBSCRIPTION_GRANTED',
        targetType: 'subscription',
        targetId: String(input.userId),
      });
    });
  }
}
