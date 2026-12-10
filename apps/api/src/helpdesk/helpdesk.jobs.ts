import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { and, eq, inArray, isNull, lte, ne, or, sql } from 'drizzle-orm';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import {
  helpdeskChatMessages,
  helpdeskChats,
  helpdeskReportMessages,
  helpdeskReports,
  users,
} from '../db/schema/index';
import { loadEnv } from '../config/env';
import { JobsService } from '../jobs/jobs.service';
import { MailService } from '../mail/mail.service';
import { helpdeskUnreadReplyAr } from '../mail/templates.ar';
import { HelpdeskReportsRepository } from './reports.repository';

const EMAIL_QUEUE = 'helpdesk.unread-email';
const ARCHIVE_QUEUE = 'helpdesk.archive';
const ONE_HOUR_MS = 60 * 60 * 1000;
const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

/** Absolute link into the web app: a bare path can't be opened from a mail client. */
function webLink(path: string): string {
  const env = loadEnv();
  const base = env.WEB_APP_URL ?? env.CORS_ORIGINS[0] ?? 'http://localhost:3000';
  return new URL(path, base).toString();
}

@Injectable()
export class HelpdeskJobs implements OnModuleInit {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly jobs: JobsService,
    private readonly mail: MailService,
    private readonly reportsRepo: HelpdeskReportsRepository,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.jobs.register(EMAIL_QUEUE, async () => {
      await this.runEmailOnce();
    });
    await this.jobs.schedule(EMAIL_QUEUE, '*/15 * * * *');

    await this.jobs.register(ARCHIVE_QUEUE, async () => {
      await this.runArchiveOnce();
    });
    await this.jobs.schedule(ARCHIVE_QUEUE, '30 2 * * *');
  }

  async runEmailOnce(now = new Date()): Promise<number> {
    const cutoff = new Date(now.getTime() - ONE_HOUR_MS);
    let sentCount = 0;

    sentCount += await this.emailUnreadReportReplies(now, cutoff);
    sentCount += await this.emailUnreadChatReplies(now, cutoff);

    return sentCount;
  }

  private async emailUnreadReportReplies(now: Date, cutoff: Date): Promise<number> {
    const candidates = await this.db
      .select({
        messageId: helpdeskReportMessages.id,
        reportId: helpdeskReportMessages.reportId,
        adviserEmail: users.email,
      })
      .from(helpdeskReportMessages)
      .innerJoin(helpdeskReports, eq(helpdeskReportMessages.reportId, helpdeskReports.id))
      .innerJoin(users, eq(helpdeskReports.adviserUserId, users.id))
      .where(
        and(
          isNull(helpdeskReportMessages.emailedAt),
          lte(helpdeskReportMessages.createdAt, cutoff),
          ne(helpdeskReportMessages.authorUserId, helpdeskReports.adviserUserId),
          or(
            isNull(helpdeskReports.adviserLastReadAt),
            sql`${helpdeskReportMessages.createdAt} > ${helpdeskReports.adviserLastReadAt}`,
          ),
        ),
      );

    if (candidates.length === 0) return 0;

    const byReport = new Map<number, { email: string; messageIds: number[] }>();
    for (const row of candidates) {
      const group = byReport.get(row.reportId) ?? { email: row.adviserEmail, messageIds: [] };
      group.messageIds.push(row.messageId);
      byReport.set(row.reportId, group);
    }

    const reportIds = [...byReport.keys()];
    const recentEmails = await this.db
      .select({ reportId: helpdeskReportMessages.reportId })
      .from(helpdeskReportMessages)
      .where(
        and(
          inArray(helpdeskReportMessages.reportId, reportIds),
          sql`${helpdeskReportMessages.emailedAt} > ${cutoff}`,
        ),
      );
    const recentlyEmailedReports = new Set(recentEmails.map((r) => r.reportId));

    let sent = 0;
    for (const [reportId, group] of byReport) {
      if (!recentlyEmailedReports.has(reportId)) {
        await this.mail.send(helpdeskUnreadReplyAr(group.email, webLink(`/helpdesk/${reportId}`)));
        sent++;
      }
      await this.db
        .update(helpdeskReportMessages)
        .set({ emailedAt: now })
        .where(inArray(helpdeskReportMessages.id, group.messageIds));
    }

    return sent;
  }

  private async emailUnreadChatReplies(now: Date, cutoff: Date): Promise<number> {
    const candidates = await this.db
      .select({
        messageId: helpdeskChatMessages.id,
        chatId: helpdeskChatMessages.chatId,
        adviserEmail: users.email,
      })
      .from(helpdeskChatMessages)
      .innerJoin(helpdeskChats, eq(helpdeskChatMessages.chatId, helpdeskChats.id))
      .innerJoin(users, eq(helpdeskChats.adviserUserId, users.id))
      .where(
        and(
          isNull(helpdeskChatMessages.emailedAt),
          lte(helpdeskChatMessages.createdAt, cutoff),
          ne(helpdeskChatMessages.authorUserId, helpdeskChats.adviserUserId),
          or(
            isNull(helpdeskChats.adviserLastReadAt),
            sql`${helpdeskChatMessages.createdAt} > ${helpdeskChats.adviserLastReadAt}`,
          ),
        ),
      );

    if (candidates.length === 0) return 0;

    const byChat = new Map<number, { email: string; messageIds: number[] }>();
    for (const row of candidates) {
      const group = byChat.get(row.chatId) ?? { email: row.adviserEmail, messageIds: [] };
      group.messageIds.push(row.messageId);
      byChat.set(row.chatId, group);
    }

    const chatIds = [...byChat.keys()];
    const recentEmails = await this.db
      .select({ chatId: helpdeskChatMessages.chatId })
      .from(helpdeskChatMessages)
      .where(
        and(
          inArray(helpdeskChatMessages.chatId, chatIds),
          sql`${helpdeskChatMessages.emailedAt} > ${cutoff}`,
        ),
      );
    const recentlyEmailedChats = new Set(recentEmails.map((r) => r.chatId));

    let sent = 0;
    for (const [chatId, group] of byChat) {
      if (!recentlyEmailedChats.has(chatId)) {
        await this.mail.send(helpdeskUnreadReplyAr(group.email, webLink('/help#support-chat')));
        sent++;
      }
      await this.db
        .update(helpdeskChatMessages)
        .set({ emailedAt: now })
        .where(inArray(helpdeskChatMessages.id, group.messageIds));
    }

    return sent;
  }

  runArchiveOnce(now = new Date()): Promise<number> {
    const cutoff = new Date(now.getTime() - NINETY_DAYS_MS);
    return this.reportsRepo.archiveSolvedBefore(this.db, cutoff, now);
  }
}
