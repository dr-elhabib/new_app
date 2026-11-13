import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { NotificationKind, todayInAlgiers } from '@oriachad/shared';
import { and, eq, isNull, lte, lt, or, sql } from 'drizzle-orm';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { followUps } from '../db/schema/index';
import { JobsService } from '../jobs/jobs.service';
import { NotificationsService } from '../notifications/notifications.service';
import { daysBefore, INACTIVITY_DAYS } from './follow-ups.service';

const QUEUE = 'follow-ups.inactivity';

/** Daily at 07:00: notify advisers once about each follow-up that went quiet for 30 days. */
@Injectable()
export class FollowUpsJob implements OnModuleInit {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly jobs: JobsService,
    private readonly notifications: NotificationsService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.jobs.register(QUEUE, async () => {
      await this.runOnce();
    });
    await this.jobs.schedule(QUEUE, '0 7 * * *');
  }

  /**
   * OPEN follow-ups whose last activity is 30+ days before `today` and that were
   * not already notified for this quiet period. Returns how many were notified.
   */
  async runOnce(today = todayInAlgiers()): Promise<number> {
    const cutoff = daysBefore(today, INACTIVITY_DAYS);
    const stale = await this.db
      .select()
      .from(followUps)
      .where(
        and(
          eq(followUps.status, 'OPEN'),
          isNull(followUps.archivedAt),
          lte(followUps.lastActivityOn, cutoff),
          or(
            isNull(followUps.inactivityNotifiedOn),
            lt(followUps.inactivityNotifiedOn, followUps.lastActivityOn),
          ),
        ),
      );
    for (const fu of stale) {
      await this.notifications.notify(fu.adviserId, NotificationKind.FOLLOW_UP_INACTIVE, {
        followUpId: fu.id,
        titleAr: fu.titleAr,
      });
      await this.db
        .update(followUps)
        .set({ inactivityNotifiedOn: today, updatedAt: sql`now()` })
        .where(eq(followUps.id, fu.id));
    }
    return stale.length;
  }
}
