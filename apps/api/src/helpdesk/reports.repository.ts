import { Inject, Injectable } from '@nestjs/common';
import {
  type CaptureLevel,
  HELPDESK_SUPPORT_SIGNATURE_AR,
  type HelpdeskAdminReportListQueryInput,
  type HelpdeskMessageView,
  type HelpdeskReportDetailView,
  type HelpdeskReportListItemView,
  type HelpdeskReportListQueryInput,
  type HelpdeskReportStatus,
  UserRole,
} from '@oriachad/shared';
import { and, desc, eq, gt, ilike, inArray, isNotNull, isNull, or, sql } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import {
  establishments,
  helpdeskReportMessageFiles,
  helpdeskReportMessages,
  helpdeskReports,
  users,
} from '../db/schema/index';
import { escapeLike } from '../common/escape-like';

export type HelpdeskReportRow = typeof helpdeskReports.$inferSelect;
export type HelpdeskMessageRow = typeof helpdeskReportMessages.$inferSelect;

export interface ReportWithAdviser {
  report: HelpdeskReportRow;
  adviser: { id: number; fullName: string; establishmentName: string | null } | null;
}

export interface MessageWithAuthor {
  message: HelpdeskMessageRow;
  authorFullName: string;
}

export type HelpdeskViewer = 'ADVISER' | 'ADMIN';

export function toMessageView(
  row: MessageWithAuthor,
  reportAdviserUserId: number,
  fileIds: number[],
  viewer: HelpdeskViewer,
): HelpdeskMessageView {
  const isAdviser = row.message.authorUserId === reportAdviserUserId;
  return {
    id: row.message.id,
    body: row.message.body,
    createdAt: row.message.createdAt.toISOString(),
    author: isAdviser ? 'ADVISER' : 'SUPPORT',
    authorName:
      !isAdviser && viewer === 'ADVISER' ? HELPDESK_SUPPORT_SIGNATURE_AR : row.authorFullName,
    fileIds,
  };
}

export function toReportListItem(
  row: ReportWithAdviser,
  unread: boolean,
): HelpdeskReportListItemView {
  return {
    id: row.report.id,
    subject: row.report.subject,
    status: row.report.status,
    lastMessageAt: row.report.lastMessageAt.toISOString(),
    unread,
    archived: row.report.archivedAt !== null,
    route: row.report.route,
    appVersion: row.report.appVersion,
    errorCodes: row.report.errorCodes,
    adviser: row.adviser,
  };
}

export function toReportDetail(
  row: ReportWithAdviser,
  messages: HelpdeskMessageView[],
  unread: boolean,
): HelpdeskReportDetailView {
  return {
    ...toReportListItem(row, unread),
    description: row.report.description,
    createdAt: row.report.createdAt.toISOString(),
    captureLevel: row.report.captureLevel,
    helpScreenKey: row.report.helpScreenKey,
    screenshotFileId: row.report.screenshotFileId,
    snapshotFileId: row.report.snapshotFileId,
    devTodoId: row.report.devTodoId,
    solvedAt: row.report.solvedAt ? row.report.solvedAt.toISOString() : null,
    messages,
  };
}

@Injectable()
export class HelpdeskReportsRepository {
  constructor(@Inject(DB) readonly executor: Database) {}

  async findActiveAdminIds(executor: Executor): Promise<number[]> {
    const rows = await executor
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.role, UserRole.ADMIN), eq(users.status, 'ACTIVE')));
    return rows.map((r) => r.id);
  }

  async insertReport(
    executor: Executor,
    data: {
      adviserUserId: number;
      subject: string;
      description: string;
      captureLevel: CaptureLevel;
      screenshotFileId: number | null;
      snapshotFileId: number;
      route: string | null;
      helpScreenKey: string | null;
      appVersion: string;
      errorCodes: string[];
      now: Date;
    },
  ): Promise<HelpdeskReportRow> {
    const [row] = await executor
      .insert(helpdeskReports)
      .values({
        adviserUserId: data.adviserUserId,
        subject: data.subject,
        description: data.description,
        status: 'OPEN',
        captureLevel: data.captureLevel,
        screenshotFileId: data.screenshotFileId,
        snapshotFileId: data.snapshotFileId,
        route: data.route,
        helpScreenKey: data.helpScreenKey,
        appVersion: data.appVersion,
        errorCodes: data.errorCodes,
        lastMessageAt: data.now,
        adviserLastReadAt: data.now,
        adminLastReadAt: null,
      })
      .returning();
    if (!row) throw new Error('Failed to insert helpdesk report');
    return row;
  }

  async findReportWithAdviserById(
    executor: Executor,
    adviserUserId: number,
    id: number,
  ): Promise<ReportWithAdviser | null> {
    const [row] = await executor
      .select({
        report: helpdeskReports,
        adviserId: users.id,
        adviserFullName: users.fullName,
        establishmentName: establishments.name,
      })
      .from(helpdeskReports)
      .leftJoin(users, eq(helpdeskReports.adviserUserId, users.id))
      .leftJoin(establishments, eq(users.establishmentId, establishments.id))
      .where(and(eq(helpdeskReports.adviserUserId, adviserUserId), eq(helpdeskReports.id, id)));

    if (!row) return null;
    return {
      report: row.report,
      adviser:
        row.adviserId !== null && row.adviserFullName !== null
          ? {
              id: row.adviserId,
              fullName: row.adviserFullName,
              establishmentName: row.establishmentName ?? null,
            }
          : null,
    };
  }

  async findReportWithAdviserByIdForAdmin(
    executor: Executor,
    id: number,
  ): Promise<ReportWithAdviser | null> {
    const [row] = await executor
      .select({
        report: helpdeskReports,
        adviserId: users.id,
        adviserFullName: users.fullName,
        establishmentName: establishments.name,
      })
      .from(helpdeskReports)
      .leftJoin(users, eq(helpdeskReports.adviserUserId, users.id))
      .leftJoin(establishments, eq(users.establishmentId, establishments.id))
      .where(eq(helpdeskReports.id, id));

    if (!row) return null;
    return {
      report: row.report,
      adviser:
        row.adviserId !== null && row.adviserFullName !== null
          ? {
              id: row.adviserId,
              fullName: row.adviserFullName,
              establishmentName: row.establishmentName ?? null,
            }
          : null,
    };
  }

  async listReports(
    executor: Executor,
    adviserUserId: number,
    query: HelpdeskReportListQueryInput,
  ): Promise<{ rows: ReportWithAdviser[]; total: number }> {
    const archivedFilter = query.archived
      ? isNotNull(helpdeskReports.archivedAt)
      : isNull(helpdeskReports.archivedAt);
    const whereClause = and(eq(helpdeskReports.adviserUserId, adviserUserId), archivedFilter);

    const rows = await executor
      .select({
        report: helpdeskReports,
        adviserId: users.id,
        adviserFullName: users.fullName,
        establishmentName: establishments.name,
      })
      .from(helpdeskReports)
      .leftJoin(users, eq(helpdeskReports.adviserUserId, users.id))
      .leftJoin(establishments, eq(users.establishmentId, establishments.id))
      .where(whereClause)
      .orderBy(desc(helpdeskReports.lastMessageAt));

    return {
      rows: rows.map((row) => ({
        report: row.report,
        adviser:
          row.adviserId !== null && row.adviserFullName !== null
            ? {
                id: row.adviserId,
                fullName: row.adviserFullName,
                establishmentName: row.establishmentName ?? null,
              }
            : null,
      })),
      total: rows.length,
    };
  }

  async listReportsForAdmin(
    executor: Executor,
    query: HelpdeskAdminReportListQueryInput,
  ): Promise<{ rows: ReportWithAdviser[]; total: number }> {
    const conditions = [
      query.archived ? isNotNull(helpdeskReports.archivedAt) : isNull(helpdeskReports.archivedAt),
    ];

    if (query.status) {
      conditions.push(eq(helpdeskReports.status, query.status));
    } else if (!query.archived) {
      conditions.push(inArray(helpdeskReports.status, ['OPEN', 'ANSWERED']));
    }
    if (query.adviserId !== undefined) {
      conditions.push(eq(helpdeskReports.adviserUserId, query.adviserId));
    }
    if (query.route) {
      conditions.push(eq(helpdeskReports.route, query.route));
    }
    if (query.errorCode) {
      conditions.push(sql`${query.errorCode} = ANY(${helpdeskReports.errorCodes})`);
    }
    if (query.appVersion) {
      conditions.push(eq(helpdeskReports.appVersion, query.appVersion));
    }
    if (query.q && query.q.trim().length > 0) {
      conditions.push(ilike(helpdeskReports.subject, `%${escapeLike(query.q.trim())}%`));
    }

    const whereClause = and(...conditions);
    const offset = (query.page - 1) * query.pageSize;

    const [countRow] = await executor
      .select({ count: sql<number>`count(*)::int` })
      .from(helpdeskReports)
      .where(whereClause);

    const rows = await executor
      .select({
        report: helpdeskReports,
        adviserId: users.id,
        adviserFullName: users.fullName,
        establishmentName: establishments.name,
      })
      .from(helpdeskReports)
      .leftJoin(users, eq(helpdeskReports.adviserUserId, users.id))
      .leftJoin(establishments, eq(users.establishmentId, establishments.id))
      .where(whereClause)
      .orderBy(desc(helpdeskReports.lastMessageAt))
      .limit(query.pageSize)
      .offset(offset);

    return {
      rows: rows.map((row) => ({
        report: row.report,
        adviser:
          row.adviserId !== null && row.adviserFullName !== null
            ? {
                id: row.adviserId,
                fullName: row.adviserFullName,
                establishmentName: row.establishmentName ?? null,
              }
            : null,
      })),
      total: countRow?.count ?? 0,
    };
  }

  async findUnreadReportIdsForAdviser(
    executor: Executor,
    reports: HelpdeskReportRow[],
  ): Promise<Set<number>> {
    if (reports.length === 0) return new Set();
    const reportIds = reports.map((r) => r.id);
    const messages = await executor
      .select({
        reportId: helpdeskReportMessages.reportId,
        authorUserId: helpdeskReportMessages.authorUserId,
        createdAt: helpdeskReportMessages.createdAt,
      })
      .from(helpdeskReportMessages)
      .where(inArray(helpdeskReportMessages.reportId, reportIds));

    const reportById = new Map(reports.map((r) => [r.id, r]));
    const unread = new Set<number>();
    for (const msg of messages) {
      const r = reportById.get(msg.reportId);
      if (!r) continue;
      if (msg.authorUserId === r.adviserUserId) continue;
      if (!r.adviserLastReadAt || msg.createdAt > r.adviserLastReadAt) {
        unread.add(r.id);
      }
    }
    return unread;
  }

  async findUnreadReportIdsForAdmin(
    executor: Executor,
    reports: HelpdeskReportRow[],
  ): Promise<Set<number>> {
    if (reports.length === 0) return new Set();
    const unread = new Set<number>();
    const toCheckMessages: HelpdeskReportRow[] = [];

    for (const r of reports) {
      if (r.adminLastReadAt === null) {
        unread.add(r.id);
      } else {
        toCheckMessages.push(r);
      }
    }

    if (toCheckMessages.length === 0) return unread;
    const messages = await executor
      .select({
        reportId: helpdeskReportMessages.reportId,
        authorUserId: helpdeskReportMessages.authorUserId,
        createdAt: helpdeskReportMessages.createdAt,
      })
      .from(helpdeskReportMessages)
      .where(inArray(helpdeskReportMessages.reportId, toCheckMessages.map((r) => r.id)));

    const reportById = new Map(toCheckMessages.map((r) => [r.id, r]));
    for (const msg of messages) {
      const r = reportById.get(msg.reportId);
      if (!r || !r.adminLastReadAt) continue;
      if (msg.authorUserId !== r.adviserUserId) continue;
      if (msg.createdAt > r.adminLastReadAt) {
        unread.add(r.id);
      }
    }
    return unread;
  }

  async listMessages(
    executor: Executor,
    reportId: number,
    afterId = 0,
  ): Promise<Array<{ row: MessageWithAuthor; fileIds: number[] }>> {
    const msgs = await executor
      .select({
        message: helpdeskReportMessages,
        authorFullName: users.fullName,
      })
      .from(helpdeskReportMessages)
      .innerJoin(users, eq(helpdeskReportMessages.authorUserId, users.id))
      .where(
        and(
          eq(helpdeskReportMessages.reportId, reportId),
          afterId > 0 ? gt(helpdeskReportMessages.id, afterId) : undefined,
        ),
      )
      .orderBy(helpdeskReportMessages.id);

    if (msgs.length === 0) return [];
    const fileLinks = await executor
      .select()
      .from(helpdeskReportMessageFiles)
      .where(
        inArray(
          helpdeskReportMessageFiles.messageId,
          msgs.map((m) => m.message.id),
        ),
      );

    const filesByMsg = new Map<number, number[]>();
    for (const link of fileLinks) {
      const list = filesByMsg.get(link.messageId) ?? [];
      list.push(link.fileId);
      filesByMsg.set(link.messageId, list);
    }

    return msgs.map((m) => ({
      row: { message: m.message, authorFullName: m.authorFullName },
      fileIds: filesByMsg.get(m.message.id) ?? [],
    }));
  }

  async insertMessage(
    executor: Executor,
    reportId: number,
    authorUserId: number,
    body: string,
    fileIds: number[],
    now: Date,
  ): Promise<MessageWithAuthor> {
    const [msg] = await executor
      .insert(helpdeskReportMessages)
      .values({ reportId, authorUserId, body, createdAt: now })
      .returning();
    if (!msg) throw new Error('Failed to insert helpdesk message');

    if (fileIds.length > 0) {
      await executor
        .insert(helpdeskReportMessageFiles)
        .values(fileIds.map((fileId) => ({ messageId: msg.id, fileId })));
    }

    const [user] = await executor
      .select({ fullName: users.fullName })
      .from(users)
      .where(eq(users.id, authorUserId));

    return { message: msg, authorFullName: user?.fullName ?? '' };
  }

  async updateReportAfterMessage(
    executor: Executor,
    reportId: number,
    patch: {
      /** Omitted for adviser messages: only admins change the status. */
      status?: HelpdeskReportStatus;
      lastMessageAt: Date;
      archivedAt?: null;
      adviserLastReadAt?: Date;
      adminLastReadAt?: Date;
    },
  ): Promise<void> {
    await executor
      .update(helpdeskReports)
      .set({
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        lastMessageAt: patch.lastMessageAt,
        ...(patch.archivedAt !== undefined ? { archivedAt: patch.archivedAt } : {}),
        ...(patch.adviserLastReadAt !== undefined
          ? { adviserLastReadAt: patch.adviserLastReadAt }
          : {}),
        ...(patch.adminLastReadAt !== undefined
          ? { adminLastReadAt: patch.adminLastReadAt }
          : {}),
        updatedAt: patch.lastMessageAt,
      })
      .where(eq(helpdeskReports.id, reportId));
  }

  /** Current status, row-locked until the surrounding transaction ends (no lost updates). */
  async lockStatus(executor: Executor, reportId: number): Promise<HelpdeskReportStatus | null> {
    const [row] = await executor
      .select({ status: helpdeskReports.status })
      .from(helpdeskReports)
      .where(eq(helpdeskReports.id, reportId))
      .for('update');
    return row?.status ?? null;
  }

  async markAdviserRead(executor: Executor, reportId: number, now: Date): Promise<void> {
    await executor
      .update(helpdeskReports)
      .set({ adviserLastReadAt: now })
      .where(eq(helpdeskReports.id, reportId));
  }

  async markAdminRead(executor: Executor, reportId: number, now: Date): Promise<void> {
    await executor
      .update(helpdeskReports)
      .set({ adminLastReadAt: now })
      .where(eq(helpdeskReports.id, reportId));
  }

  async markSolved(
    executor: Executor,
    reportId: number,
    now: Date,
  ): Promise<HelpdeskReportRow | null> {
    const [row] = await executor
      .update(helpdeskReports)
      .set({
        status: 'SOLVED',
        solvedAt: now,
        updatedAt: now,
      })
      .where(eq(helpdeskReports.id, reportId))
      .returning();
    return row ?? null;
  }

  async markReopened(
    executor: Executor,
    reportId: number,
    now: Date,
  ): Promise<HelpdeskReportRow | null> {
    const [row] = await executor
      .update(helpdeskReports)
      .set({
        status: 'OPEN',
        solvedAt: null,
        archivedAt: null,
        updatedAt: now,
      })
      .where(eq(helpdeskReports.id, reportId))
      .returning();
    return row ?? null;
  }

  async setArchived(
    executor: Executor,
    reportId: number,
    archivedAt: Date | null,
    now: Date,
  ): Promise<HelpdeskReportRow | null> {
    const [row] = await executor
      .update(helpdeskReports)
      .set({ archivedAt, updatedAt: now })
      .where(eq(helpdeskReports.id, reportId))
      .returning();
    return row ?? null;
  }

  /** Links the dev-todo only if none is linked yet; false when another request won. */
  async claimDevTodoId(
    executor: Executor,
    reportId: number,
    devTodoId: number,
    now: Date,
  ): Promise<boolean> {
    const rows = await executor
      .update(helpdeskReports)
      .set({ devTodoId, updatedAt: now })
      .where(and(eq(helpdeskReports.id, reportId), isNull(helpdeskReports.devTodoId)))
      .returning();
    return rows.length > 0;
  }

  async listAllowedFileIds(executor: Executor, report: HelpdeskReportRow): Promise<number[]> {
    const ids = new Set<number>([report.snapshotFileId]);
    if (report.screenshotFileId !== null) {
      ids.add(report.screenshotFileId);
    }
    const attached = await executor
      .select({ fileId: helpdeskReportMessageFiles.fileId })
      .from(helpdeskReportMessageFiles)
      .innerJoin(
        helpdeskReportMessages,
        eq(helpdeskReportMessageFiles.messageId, helpdeskReportMessages.id),
      )
      .where(eq(helpdeskReportMessages.reportId, report.id));

    for (const row of attached) {
      ids.add(row.fileId);
    }
    return [...ids];
  }

  async archiveSolvedBefore(executor: Executor, cutoff: Date, now: Date): Promise<number> {
    const rows = await executor
      .update(helpdeskReports)
      .set({ archivedAt: now, updatedAt: now })
      .where(
        and(
          eq(helpdeskReports.status, 'SOLVED'),
          isNull(helpdeskReports.archivedAt),
          or(isNotNull(helpdeskReports.solvedAt)),
          sql`${helpdeskReports.solvedAt} <= ${cutoff}`,
        ),
      )
      .returning();
    return rows.length;
  }
}
