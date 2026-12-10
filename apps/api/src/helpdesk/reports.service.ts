import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  type AuthPrincipal,
  applyCaptureLevel,
  capSnapshotSize,
  ErrorCode,
  extractReportFacts,
  type HelpdeskAdminReportListQueryInput,
  type HelpdeskMessageCreateInput,
  type HelpdeskMessageView,
  type HelpdeskReportCreateInput,
  type HelpdeskReportDetailView,
  type HelpdeskReportListQueryInput,
  type HelpdeskReportListResponse,
  helpdeskSnapshotSchema,
  nextReportStatus,
  NotificationKind,
  type StoredFile,
} from '@oriachad/shared';
import type { Readable } from 'node:stream';
import { DevTodosAdminService } from '../admin/dev-todos.service';
import { loadAppVersion } from '../common/app-version';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import type { FileUploadInput } from '../files/files.service';
import { NotificationsService } from '../notifications/notifications.service';
import { HelpdeskConfig } from './helpdesk-config';
import { HelpdeskFilesService } from './helpdesk-files.service';
import {
  HelpdeskReportsRepository,
  toMessageView,
  toReportDetail,
  toReportListItem,
} from './reports.repository';

@Injectable()
export class HelpdeskReportsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly repo: HelpdeskReportsRepository,
    private readonly config: HelpdeskConfig,
    private readonly helpdeskFiles: HelpdeskFilesService,
    private readonly notifications: NotificationsService,
    private readonly devTodos: DevTodosAdminService,
  ) {}

  async create(
    principal: AuthPrincipal,
    input: HelpdeskReportCreateInput,
    snapshotJson: Buffer,
    screenshot: FileUploadInput | null,
  ): Promise<HelpdeskReportDetailView> {
    let rawJson: unknown;
    try {
      rawJson = JSON.parse(snapshotJson.toString('utf8'));
    } catch {
      throw new AppError(ErrorCode.VALIDATION, { field: 'snapshot' });
    }
    const parsed = helpdeskSnapshotSchema.safeParse(rawJson);
    if (!parsed.success) {
      throw new AppError(ErrorCode.VALIDATION, { field: 'snapshot' });
    }

    const level = this.config.captureLevel;
    const processedSnapshot = capSnapshotSize(applyCaptureLevel(parsed.data, level));
    const facts = extractReportFacts(processedSnapshot);

    // The screenshot is a bonus: an oversized or unreadable image drops only the image,
    // never the report (the snapshot and description are what the admin needs most).
    const screenshotFile = screenshot ? await this.saveScreenshotOrSkip(principal, screenshot) : null;
    const snapshotFile = await this.helpdeskFiles.saveSnapshot(principal, processedSnapshot);

    const now = new Date();
    const appVersion = loadAppVersion();

    const created = await this.db.transaction(async (tx) => {
      const row = await this.repo.insertReport(tx, {
        adviserUserId: principal.userId,
        subject: input.subject,
        description: input.description,
        captureLevel: level,
        screenshotFileId: screenshotFile?.id ?? null,
        snapshotFileId: snapshotFile.id,
        route: facts.route,
        helpScreenKey: facts.helpScreenKey,
        appVersion,
        errorCodes: facts.errorCodes,
        now,
      });
      return this.repo.findReportWithAdviserById(tx, principal.userId, row.id);
    });

    if (!created) throw new AppError(ErrorCode.UNKNOWN);

    const adminIds = await this.repo.findActiveAdminIds(this.db);
    await Promise.all(
      adminIds.map((adminId) =>
        this.notifications.notify(adminId, NotificationKind.HELPDESK_REPORT_NEW, {
          reportId: created.report.id,
          subject: input.subject,
          adviserName: created.adviser?.fullName ?? null,
          establishmentName: created.adviser?.establishmentName ?? null,
        }),
      ),
    );

    return toReportDetail(created, [], false);
  }

  private async saveScreenshotOrSkip(
    principal: AuthPrincipal,
    screenshot: FileUploadInput,
  ): Promise<StoredFile | null> {
    try {
      return await this.helpdeskFiles.saveScreenshot(principal, screenshot);
    } catch (err) {
      if (
        err instanceof AppError &&
        (err.code === ErrorCode.UPLOAD_TOO_LARGE || err.code === ErrorCode.UPLOAD_TYPE_NOT_ALLOWED)
      ) {
        return null;
      }
      throw err;
    }
  }

  async listOwn(
    principal: AuthPrincipal,
    query: HelpdeskReportListQueryInput,
  ): Promise<HelpdeskReportListResponse> {
    const { rows, total } = await this.repo.listReports(this.db, principal.userId, query);
    const unreadIds = await this.repo.findUnreadReportIdsForAdviser(
      this.db,
      rows.map((r) => r.report),
    );
    return {
      items: rows.map((row) => toReportListItem(row, unreadIds.has(row.report.id))),
      total,
    };
  }

  async getOwn(principal: AuthPrincipal, id: number): Promise<HelpdeskReportDetailView> {
    const found = await this.repo.findReportWithAdviserById(this.db, principal.userId, id);
    if (!found) throw new AppError(ErrorCode.NOT_FOUND);

    const now = new Date();
    await this.repo.markAdviserRead(this.db, id, now);
    const msgs = await this.repo.listMessages(this.db, id);
    const views = msgs.map((m) =>
      toMessageView(m.row, found.report.adviserUserId, m.fileIds, 'ADVISER'),
    );
    return toReportDetail(found, views, false);
  }

  async messagesAfter(
    principal: AuthPrincipal,
    id: number,
    after: number,
  ): Promise<HelpdeskMessageView[]> {
    const found = await this.repo.findReportWithAdviserById(this.db, principal.userId, id);
    if (!found) throw new AppError(ErrorCode.NOT_FOUND);

    await this.repo.markAdviserRead(this.db, id, new Date());
    const msgs = await this.repo.listMessages(this.db, id, after);
    return msgs.map((m) =>
      toMessageView(m.row, found.report.adviserUserId, m.fileIds, 'ADVISER'),
    );
  }

  async postAdviserMessage(
    principal: AuthPrincipal,
    id: number,
    input: HelpdeskMessageCreateInput,
    images: FileUploadInput[],
  ): Promise<HelpdeskMessageView> {
    const found = await this.repo.findReportWithAdviserById(this.db, principal.userId, id);
    if (!found) throw new AppError(ErrorCode.NOT_FOUND);

    const savedImages = await Promise.all(
      images.map((img) => this.helpdeskFiles.saveReplyImage(principal, img)),
    );
    const fileIds = savedImages.map((f) => f.id);
    const now = new Date();

    const msg = await this.db.transaction(async (tx) => {
      const inserted = await this.repo.insertMessage(
        tx,
        id,
        principal.userId,
        input.body,
        fileIds,
        now,
      );
      // Only admins change the status: an adviser's message leaves it (and the archive) as is.
      await this.repo.updateReportAfterMessage(tx, id, {
        lastMessageAt: now,
        adviserLastReadAt: now,
      });
      return inserted;
    });

    const adminIds = await this.repo.findActiveAdminIds(this.db);
    await Promise.all(
      adminIds.map((adminId) =>
        this.notifications.notify(adminId, NotificationKind.HELPDESK_REPORT_ADVISER_REPLY, {
          reportId: id,
          subject: found.report.subject,
          preview: input.body.slice(0, 80),
          adviserName: found.adviser?.fullName ?? null,
          establishmentName: found.adviser?.establishmentName ?? null,
        }),
      ),
    );

    return toMessageView(msg, found.report.adviserUserId, fileIds, 'ADVISER');
  }

  async openOwnFile(
    principal: AuthPrincipal,
    id: number,
    fileId: number,
  ): Promise<{ meta: StoredFile; stream: Readable }> {
    const found = await this.repo.findReportWithAdviserById(this.db, principal.userId, id);
    if (!found) throw new AppError(ErrorCode.NOT_FOUND);

    const allowedFileIds = await this.repo.listAllowedFileIds(this.db, found.report);
    return this.helpdeskFiles.open(principal, fileId, allowedFileIds, found.report.adviserUserId);
  }

  async listForAdmin(
    query: HelpdeskAdminReportListQueryInput,
  ): Promise<HelpdeskReportListResponse> {
    const { rows, total } = await this.repo.listReportsForAdmin(this.db, query);
    const unreadIds = await this.repo.findUnreadReportIdsForAdmin(
      this.db,
      rows.map((r) => r.report),
    );
    return {
      items: rows.map((row) => toReportListItem(row, unreadIds.has(row.report.id))),
      total,
    };
  }

  async getForAdmin(_admin: AuthPrincipal, id: number): Promise<HelpdeskReportDetailView> {
    const found = await this.repo.findReportWithAdviserByIdForAdmin(this.db, id);
    if (!found) throw new AppError(ErrorCode.NOT_FOUND);

    await this.repo.markAdminRead(this.db, id, new Date());
    const msgs = await this.repo.listMessages(this.db, id);
    const views = msgs.map((m) =>
      toMessageView(m.row, found.report.adviserUserId, m.fileIds, 'ADMIN'),
    );
    return toReportDetail(found, views, false);
  }

  async messagesAfterForAdmin(id: number, after: number): Promise<HelpdeskMessageView[]> {
    const found = await this.repo.findReportWithAdviserByIdForAdmin(this.db, id);
    if (!found) throw new AppError(ErrorCode.NOT_FOUND);

    await this.repo.markAdminRead(this.db, id, new Date());
    const msgs = await this.repo.listMessages(this.db, id, after);
    return msgs.map((m) =>
      toMessageView(m.row, found.report.adviserUserId, m.fileIds, 'ADMIN'),
    );
  }

  async postSupportMessage(
    admin: AuthPrincipal,
    id: number,
    input: HelpdeskMessageCreateInput,
    images: FileUploadInput[],
  ): Promise<HelpdeskMessageView> {
    const found = await this.repo.findReportWithAdviserByIdForAdmin(this.db, id);
    if (!found) throw new AppError(ErrorCode.NOT_FOUND);

    const savedImages = await Promise.all(
      images.map((img) => this.helpdeskFiles.saveReplyImage(admin, img)),
    );
    const fileIds = savedImages.map((f) => f.id);
    const now = new Date();

    const msg = await this.db.transaction(async (tx) => {
      const inserted = await this.repo.insertMessage(
        tx,
        id,
        admin.userId,
        input.body,
        fileIds,
        now,
      );
      // Read the status under a row lock so a concurrent solve/reopen is not overwritten.
      const current = (await this.repo.lockStatus(tx, id)) ?? found.report.status;
      await this.repo.updateReportAfterMessage(tx, id, {
        status: nextReportStatus(current, 'SUPPORT_MESSAGE'),
        lastMessageAt: now,
        adminLastReadAt: now,
      });
      return inserted;
    });

    await this.notifications.notify(
      found.report.adviserUserId,
      NotificationKind.HELPDESK_REPORT_REPLY,
      {
        reportId: id,
        subject: found.report.subject,
        preview: input.body.slice(0, 80),
      },
    );

    return toMessageView(msg, found.report.adviserUserId, fileIds, 'ADMIN');
  }

  async solveForAdmin(admin: AuthPrincipal, id: number): Promise<HelpdeskReportDetailView> {
    const found = await this.repo.findReportWithAdviserByIdForAdmin(this.db, id);
    if (!found) throw new AppError(ErrorCode.NOT_FOUND);

    await this.repo.markSolved(this.db, id, new Date());
    return this.getForAdmin(admin, id);
  }

  async reopenForAdmin(admin: AuthPrincipal, id: number): Promise<HelpdeskReportDetailView> {
    const found = await this.repo.findReportWithAdviserByIdForAdmin(this.db, id);
    if (!found) throw new AppError(ErrorCode.NOT_FOUND);

    await this.repo.markReopened(this.db, id, new Date());
    return this.getForAdmin(admin, id);
  }

  async setArchived(
    admin: AuthPrincipal,
    id: number,
    archived: boolean,
  ): Promise<HelpdeskReportDetailView> {
    const found = await this.repo.findReportWithAdviserByIdForAdmin(this.db, id);
    if (!found) throw new AppError(ErrorCode.NOT_FOUND);

    if (archived && found.report.status !== 'SOLVED') {
      throw new AppError(ErrorCode.CONFLICT);
    }

    const now = new Date();
    await this.repo.setArchived(this.db, id, archived ? now : null, now);
    return this.getForAdmin(admin, id);
  }

  async createDevTodo(admin: AuthPrincipal, id: number): Promise<HelpdeskReportDetailView> {
    const found = await this.repo.findReportWithAdviserByIdForAdmin(this.db, id);
    if (!found) throw new AppError(ErrorCode.NOT_FOUND);
    if (found.report.devTodoId !== null) {
      throw new AppError(ErrorCode.CONFLICT);
    }

    const todo = await this.devTodos.create(admin.userId, {
      title: found.report.subject.slice(0, 200),
      description: `${found.report.description}\n\n— بلاغ الدعم #${id}: /admin/helpdesk/reports/${id}`,
      type: 'bug',
      priority: 'medium',
      initialStatus: 'reported',
    });

    // Two clicks may both pass the check above: only one link wins, the loser's todo is removed.
    const claimed = await this.repo.claimDevTodoId(this.db, id, todo.id, new Date());
    if (!claimed) {
      await this.devTodos.remove(todo.id);
      throw new AppError(ErrorCode.CONFLICT);
    }
    return this.getForAdmin(admin, id);
  }

  async openFileForAdmin(
    admin: AuthPrincipal,
    id: number,
    fileId: number,
  ): Promise<{ meta: StoredFile; stream: Readable }> {
    const found = await this.repo.findReportWithAdviserByIdForAdmin(this.db, id);
    if (!found) throw new AppError(ErrorCode.NOT_FOUND);

    const allowedFileIds = await this.repo.listAllowedFileIds(this.db, found.report);
    return this.helpdeskFiles.open(admin, fileId, allowedFileIds, found.report.adviserUserId);
  }
}
