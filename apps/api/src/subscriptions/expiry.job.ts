import { Inject, Injectable } from '@nestjs/common';
import { NotificationKind, todayInAlgiers } from '@oriachad/shared';
import { eq, isNull } from 'drizzle-orm';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { subscriptions, users } from '../db/schema/index';
import { MailService } from '../mail/mail.service';
import { subscriptionExpiringMail } from '../mail/templates.ar';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class ExpiryJob {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly mail: MailService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Checks for active subscriptions expiring within 15 days that haven't received a reminder.
   * Sends an email and notification, and records `reminderSentAt`.
   */
  async runOnce(today = todayInAlgiers()): Promise<number> {
    const candidateSubs = await this.db
      .select()
      .from(subscriptions)
      .where(isNull(subscriptions.reminderSentAt));

    const todayDate = new Date(today + 'T00:00:00Z');
    let reminded = 0;

    for (const sub of candidateSubs) {
      const endsOnDate = new Date(sub.endsOn + 'T00:00:00Z');
      const diffMs = endsOnDate.getTime() - todayDate.getTime();
      const diffDays = Math.round(diffMs / (24 * 60 * 60 * 1000));

      if (diffDays >= 0 && diffDays <= 15) {
        const [user] = await this.db
          .select()
          .from(users)
          .where(eq(users.id, sub.userId))
          .limit(1);

        if (!user) continue;

        await this.mail.send(subscriptionExpiringMail(user.email, sub.endsOn));
        await this.notifications.notify(user.id, NotificationKind.SUBSCRIPTION_EXPIRING, {
          endsOn: sub.endsOn,
        });

        await this.db
          .update(subscriptions)
          .set({ reminderSentAt: new Date() })
          .where(eq(subscriptions.id, sub.id));

        reminded++;
      }
    }

    return reminded;
  }
}
