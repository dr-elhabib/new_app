import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  checkRows,
  ErrorCode,
  type ImportReport,
  locateHeader,
  UsageEvent,
} from '@oriachad/shared';
import { and, desc, eq } from 'drizzle-orm';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { OwnerScope } from '../access/scope';
import { AliasesService } from '../aliases/aliases.service';
import { loadEnv } from '../config/env';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { files, importBatches } from '../db/schema/index';
import { UsageService } from '../telemetry/usage.service';
import { ImportRegistry } from './registry';
import { readGrid } from './xlsx';

@Injectable()
export class ImportsService {
  private readonly env = loadEnv();

  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly aliases: AliasesService,
    private readonly registry: ImportRegistry,
    private readonly usage?: UsageService,
  ) {}

  /**
   * Check an uploaded spreadsheet against the import definition.
   * Scans headers, validates row schemas, and optionally runs resolver checks.
   */
  async check(
    scope: OwnerScope,
    kind: string,
    fileId: number,
    options?: unknown,
  ): Promise<ImportReport<unknown>> {
    const { grid, def } = await this.loadAndVerifyFile(scope, kind, fileId);

    let parsedOptions: unknown = options;
    if (def.optionsSchema) {
      const result = def.optionsSchema.safeParse(options);
      if (!result.success) {
        throw new AppError(ErrorCode.VALIDATION, {
          field: 'options',
          details: result.error.issues,
        });
      }
      parsedOptions = result.data;
    }

    const match = locateHeader(grid, def.columns);
    if (!match) {
      const requiredKeys = def.columns.filter((c) => c.required).map((c) => c.key);
      throw new AppError(ErrorCode.IMPORT_HEADER_MISMATCH, {
        details: { missing: requiredKeys },
      });
    }

    const { rows, issues } = checkRows(grid, match, def, parsedOptions);

    if (def.resolve) {
      const resolveIssues = await def.resolve(rows, {
        scope,
        aliases: this.aliases,
        options: parsedOptions,
      });
      issues.push(...resolveIssues);
    }

    const issueRowSet = new Set(issues.map((i) => i.row));
    const validRows = rows.filter((r) => !issueRowSet.has(r.row));
    const totalDataRows =
      rows.length + issueRowSet.size - rows.filter((r) => issueRowSet.has(r.row)).length;

    const nonBlockingCodes =
      def.kind === 'STUDENTS' ? new Set(['CLASS_MISSING']) : new Set<string>();
    const blockingIssues = issues.filter((i) => !nonBlockingCodes.has(i.code));

    this.usage?.record(UsageEvent.IMPORT_CHECKED, scope.adviserId, { kind, fileId });

    return {
      kind,
      fileId,
      headerRow: match.rowIndex + 1,
      totalRows: totalDataRows,
      validRows: validRows.length,
      issues,
      skippedRows: [],
      unknownHeaders: match.unknown,
      preview: validRows.slice(0, 5).map((r) => r.value),
      canCommit: blockingIssues.length === 0,
    };
  }

  /**
   * Commit the import. Re-reads the file from disk, verifies no unhandled issues remain,
   * then runs def.commit and records the batch in a single database transaction.
   */
  async commit(
    scope: OwnerScope,
    kind: string,
    fileId: number,
    skipRows: number[] = [],
    options?: unknown,
  ): Promise<{ batchId: number; committed: number }> {
    const { grid, def } = await this.loadAndVerifyFile(scope, kind, fileId);

    if (scope.readOnly && !(scope.isPreviousYear && def.allowPreviousYear)) {
      throw new AppError(ErrorCode.YEAR_READ_ONLY);
    }

    let parsedOptions: unknown = options;
    if (def.optionsSchema) {
      const result = def.optionsSchema.safeParse(options);
      if (!result.success) {
        throw new AppError(ErrorCode.VALIDATION, {
          field: 'options',
          details: result.error.issues,
        });
      }
      parsedOptions = result.data;
    }

    const match = locateHeader(grid, def.columns);
    if (!match) {
      const requiredKeys = def.columns.filter((c) => c.required).map((c) => c.key);
      throw new AppError(ErrorCode.IMPORT_HEADER_MISMATCH, {
        details: { missing: requiredKeys },
      });
    }

    const { rows, issues } = checkRows(grid, match, def, parsedOptions);
    if (def.resolve) {
      const resolveIssues = await def.resolve(rows, {
        scope,
        aliases: this.aliases,
        options: parsedOptions,
      });
      issues.push(...resolveIssues);
    }

    const nonBlockingCodes =
      def.kind === 'STUDENTS' ? new Set(['CLASS_MISSING']) : new Set<string>();
    const skipSet = new Set(skipRows);
    const unhandledIssues = issues.filter(
      (issue) => !nonBlockingCodes.has(issue.code) && !skipSet.has(issue.row),
    );
    if (unhandledIssues.length > 0) {
      throw new AppError(ErrorCode.IMPORT_HAS_ERRORS, {
        details: { issues: unhandledIssues },
      });
    }

    const commitRows = rows.filter((r) => !skipSet.has(r.row)).map((r) => r.value);

    const skippedList = issues
      .filter((i) => skipSet.has(i.row))
      .map((i) => ({ row: i.row, code: i.code, column: i.column }));

    return await this.db.transaction(async (tx) => {
      const { committed } = await def.commit(commitRows, {
        scope,
        aliases: this.aliases,
        options: parsedOptions,
        tx: tx as Database,
      });

      const [batch] = await tx
        .insert(importBatches)
        .values({
          adviserId: scope.adviserId,
          schoolYearId: scope.yearId,
          kind,
          fileId,
          committedRows: committed,
          skippedRows: skippedList,
        })
        .returning();

      if (!batch) throw new Error('Failed to record import batch');
      this.usage?.record(UsageEvent.IMPORT_COMMITTED, scope.adviserId, {
        kind,
        fileId,
        committed,
      });
      return { batchId: batch.id, committed };
    });
  }

  async listBatches(scope: OwnerScope, kind?: string) {
    const conditions = [
      eq(importBatches.adviserId, scope.adviserId),
      eq(importBatches.schoolYearId, scope.yearId),
    ];
    if (kind) {
      conditions.push(eq(importBatches.kind, kind));
    }

    return this.db
      .select()
      .from(importBatches)
      .where(and(...conditions))
      .orderBy(desc(importBatches.createdAt));
  }

  private async loadAndVerifyFile(scope: OwnerScope, kind: string, fileId: number) {
    const [file] = await this.db.select().from(files).where(eq(files.id, fileId)).limit(1);

    if (!file || file.ownerUserId !== scope.adviserId || file.kind !== 'SPREADSHEET') {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const fullPath = path.resolve(this.env.STORAGE_DIR, file.storagePath);
    const buffer = await readFile(fullPath);
    const grid = await readGrid(buffer);
    const def = this.registry.get(kind);

    return { file, buffer, grid, def };
  }
}
