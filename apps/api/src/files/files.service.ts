import { Inject, Injectable } from '@nestjs/common';
import {
  ALLOWED_MIME_BY_KIND,
  AppError,
  type AuthPrincipal,
  ErrorCode,
  type FileKind,
  type StoredFile,
  UsageEvent,
  UserRole,
} from '@oriachad/shared';
import { eq } from 'drizzle-orm';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Readable } from 'node:stream';
import { loadEnv } from '../config/env';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { files } from '../db/schema/index';
import type { UsageService } from '../telemetry/usage.service';
import { resolveMime } from './sniff';

export interface FileUploadInput {
  buffer: Buffer;
  originalName: string;
}

@Injectable()
export class FilesService {
  private readonly env = loadEnv();

  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly usage?: UsageService,
  ) {}

  /**
   * Save an uploaded file after validating its sniffed MIME type and size limit.
   * Path on disk: STORAGE_DIR/YYYY/MM/<uuid> (the original name is never part of the path).
   */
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
    const filename = randomUUID();
    const storagePath = path.join(year, month, filename);
    const fullPath = path.resolve(this.env.STORAGE_DIR, storagePath);

    await mkdir(path.dirname(fullPath), { recursive: true });
    await writeFile(fullPath, upload.buffer);

    const [row] = await this.db
      .insert(files)
      .values({
        ownerUserId: owner.userId,
        kind,
        mime,
        sizeBytes: upload.buffer.length,
        sha256,
        storagePath,
        originalName: upload.originalName,
      })
      .returning();

    if (!row) {
      throw new Error('Failed to insert file record');
    }

    this.usage?.record(UsageEvent.FILE_UPLOADED, owner.userId, { kind, fileId: row.id });

    return this.toStoredFile(row);
  }

  /**
   * Open a file stream.
   * Access rule: the owner can open their files, an admin only ATTESTATION files, anyone else gets NOT_FOUND.
   */
  async open(
    principal: AuthPrincipal,
    id: number,
  ): Promise<{ meta: StoredFile; stream: Readable }> {
    const [row] = await this.db.select().from(files).where(eq(files.id, id)).limit(1);
    if (!row) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const isOwner = row.ownerUserId === principal.userId;
    const isAdminAttestation = principal.role === UserRole.ADMIN && row.kind === 'ATTESTATION';
    if (!isOwner && !isAdminAttestation) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const fullPath = path.resolve(this.env.STORAGE_DIR, row.storagePath);
    if (!existsSync(fullPath)) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    return {
      meta: this.toStoredFile(row),
      stream: createReadStream(fullPath),
    };
  }

  private toStoredFile(row: typeof files.$inferSelect): StoredFile {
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
