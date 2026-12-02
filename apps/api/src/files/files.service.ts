import { Injectable } from '@nestjs/common';
import {
  ALLOWED_MIME_BY_KIND,
  AppError,
  type AuthPrincipal,
  ErrorCode,
  FileKind,
  MIME,
  type StoredFile,
  UsageEvent,
  UserRole,
} from '@oriachad/shared';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Readable } from 'node:stream';
import { loadEnv } from '../config/env';
import { AuditService } from '../common/audit.service';
import { UsageService } from '../telemetry/usage.service';
import { type FileDbRow, FilesRepository } from './files.repository';
import { resolveMime } from './sniff';

/** An image a document prints, read server-side for its owner. */
export interface OwnedImage {
  bytes: Buffer;
  mime: typeof MIME.PNG | typeof MIME.JPEG;
}

export interface FileUploadInput {
  buffer: Buffer;
  originalName: string;
}

@Injectable()
export class FilesService {
  private readonly env = loadEnv();

  constructor(
    private readonly repo: FilesRepository,
    private readonly audit: AuditService,
    private readonly usage?: UsageService,
  ) {}

  async save(owner: AuthPrincipal, kind: FileKind, upload: FileUploadInput): Promise<StoredFile> {
    if (upload.buffer.length > this.env.MAX_UPLOAD_BYTES) {
      throw new AppError(ErrorCode.UPLOAD_TOO_LARGE);
    }

    const mime = resolveMime(upload.buffer, upload.originalName);
    const allowed = ALLOWED_MIME_BY_KIND[kind];
    if (!mime || !allowed || !allowed.includes(mime)) {
      throw new AppError(ErrorCode.UPLOAD_TYPE_NOT_ALLOWED);
    }

    const sha256 = createHash('sha256').update(upload.buffer).digest('hex');
    const now = new Date();
    const year = String(now.getFullYear());
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const storagePath = path.join(year, month, randomUUID());
    const fullPath = path.resolve(this.env.STORAGE_DIR, storagePath);

    await mkdir(path.dirname(fullPath), { recursive: true });
    await writeFile(fullPath, upload.buffer);

    const row = await this.repo.insert(this.repo.executor, {
      ownerUserId: owner.userId,
      kind,
      mime,
      sizeBytes: upload.buffer.length,
      sha256,
      storagePath,
      originalName: upload.originalName,
    });
    if (!row) throw new AppError(ErrorCode.UNKNOWN);

    this.usage?.record(UsageEvent.FILE_UPLOADED, owner.userId, { kind, fileId: row.id });
    return this.toStoredFile(row);
  }

  async open(
    principal: AuthPrincipal,
    id: number,
  ): Promise<{ meta: StoredFile; stream: Readable }> {
    const row = await this.repo.findById(this.repo.executor, id);
    if (!row) throw new AppError(ErrorCode.NOT_FOUND);

    const isOwner = row.ownerUserId === principal.userId;
    const isAdminAttestation = principal.role === UserRole.ADMIN && row.kind === 'ATTESTATION';
    if (!isOwner && !isAdminAttestation) throw new AppError(ErrorCode.NOT_FOUND);

    const fullPath = path.resolve(this.env.STORAGE_DIR, row.storagePath);
    if (!existsSync(fullPath)) throw new AppError(ErrorCode.NOT_FOUND);

    if (isAdminAttestation && !isOwner) {
      await this.audit.record(this.repo.executor, {
        actorUserId: principal.userId,
        action: 'ATTESTATION_ACCESSED',
        targetType: 'file',
        targetId: String(row.id),
        meta: JSON.stringify({ ownerUserId: row.ownerUserId }),
      });
    }

    return { meta: this.toStoredFile(row), stream: createReadStream(fullPath) };
  }

  /**
   * The bytes of an image the owner uploaded, for printing it. Null when the file is missing,
   * belongs to someone else, or is not a PNG/JPEG image.
   */
  async readOwnedImage(ownerUserId: number, id: number): Promise<OwnedImage | null> {
    const row = await this.repo.findById(this.repo.executor, id);
    if (!row || row.ownerUserId !== ownerUserId || row.kind !== FileKind.IMAGE) return null;
    const mime = row.mime === MIME.PNG || row.mime === MIME.JPEG ? row.mime : null;
    if (!mime) return null;
    try {
      return { bytes: await readFile(path.resolve(this.env.STORAGE_DIR, row.storagePath)), mime };
    } catch {
      return null;
    }
  }

  /**
   * Open a stored file without owner-only checks; callers must enforce their own
   * authorization (e.g. admin-only dev-todo attachments).
   */
  async openInternal(id: number): Promise<{ meta: StoredFile; stream: Readable }> {
    const row = await this.repo.findById(this.repo.executor, id);
    if (!row) throw new AppError(ErrorCode.NOT_FOUND);

    const fullPath = path.resolve(this.env.STORAGE_DIR, row.storagePath);
    if (!existsSync(fullPath)) throw new AppError(ErrorCode.NOT_FOUND);

    return { meta: this.toStoredFile(row), stream: createReadStream(fullPath) };
  }

  private toStoredFile(row: FileDbRow): StoredFile {
    return {
      id: row.id,
      kind: row.kind,
      mime: row.mime,
      sizeBytes: row.sizeBytes,
      sha256: row.sha256,
      originalName: row.originalName,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
