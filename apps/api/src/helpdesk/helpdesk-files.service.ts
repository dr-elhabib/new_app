import { Injectable } from '@nestjs/common';
import {
  AppError,
  type AuthPrincipal,
  ErrorCode,
  FileKind,
  type HelpdeskSnapshot,
  type StoredFile,
  UserRole,
} from '@oriachad/shared';
import type { Readable } from 'node:stream';
import { AuditService } from '../common/audit.service';
import { type FileUploadInput, FilesService } from '../files/files.service';

@Injectable()
export class HelpdeskFilesService {
  constructor(
    private readonly filesService: FilesService,
    private readonly audit: AuditService,
  ) {}

  saveScreenshot(owner: AuthPrincipal, upload: FileUploadInput): Promise<StoredFile> {
    return this.filesService.save(owner, FileKind.HELPDESK_SCREENSHOT, upload);
  }

  saveSnapshot(owner: AuthPrincipal, snapshot: HelpdeskSnapshot): Promise<StoredFile> {
    return this.filesService.save(owner, FileKind.HELPDESK_SNAPSHOT, {
      buffer: Buffer.from(JSON.stringify(snapshot), 'utf8'),
      originalName: 'snapshot.json',
    });
  }

  saveReplyImage(owner: AuthPrincipal, upload: FileUploadInput): Promise<StoredFile> {
    return this.filesService.save(owner, FileKind.IMAGE, upload);
  }

  async open(
    principal: AuthPrincipal,
    fileId: number,
    allowedFileIds: number[],
    reportOwnerUserId: number,
  ): Promise<{ meta: StoredFile; stream: Readable }> {
    if (!allowedFileIds.includes(fileId)) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const result = await this.filesService.openInternal(fileId);

    if (principal.role === UserRole.ADMIN) {
      await this.audit.record(undefined, {
        actorUserId: principal.userId,
        action: 'HELPDESK_FILE_ACCESSED',
        targetType: 'file',
        targetId: String(fileId),
        meta: JSON.stringify({ reportOwnerUserId }),
      });
    }

    return result;
  }
}
