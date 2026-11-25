import { Injectable } from '@nestjs/common';
import { NotificationKind, todayInAlgiers } from '@oriachad/shared';
import { MailService } from '../mail/mail.service';
import { subscriptionExpiringMail } from '../mail/templates.ar';
import { NotificationsService } from '../notifications/notifications.service';
import { SubscriptionsRepository } from './subscriptions.repository';

@Injectable()
export class ExpiryJob {
  constructor(
    private readonly repo: SubscriptionsRepository,
    private readonly mail: MailService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Checks for active subscriptions expiring within 15 days that haven't received a reminder.
   * Sends an email and notification, and records `reminderSentAt`.
   */
  async runOnce(today = todayInAlgiers()): Promise<number> {
    const candidateSubs = await this.repo.listPendingReminders(this.repo.executor);
    const todayDate = new Date(today + 'T00:00:00Z');
    let reminded = 0;

    for (const sub of candidateSubs) {
      const endsOnDate = new Date(sub.endsOn + 'T00:00:00Z');
      const diffDays = Math.round(
        (endsOnDate.getTime() - todayDate.getTime()) / (24 * 60 * 60 * 1000),
      );

      if (diffDays >= 0 && diffDays <= 15) {
        const user = await this.repo.findUserById(this.repo.executor, sub.userId);
        if (!user) continue;

        await this.mail.send(subscriptionExpiringMail(user.email, sub.endsOn));
        await this.notifications.notify(user.id, NotificationKind.SUBSCRIPTION_EXPIRING, {
          endsOn: sub.endsOn,
        });
        await this.repo.markReminderSent(this.repo.executor, sub.id);
        reminded++;
      }
    }

    return reminded;
  }
}
