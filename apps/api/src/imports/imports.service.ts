import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  checkRows,
  ErrorCode,
  type ImportReport,
  locateHeader,
  normalizeArabic,
  parseClassCode,
  type SchoolType,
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
import { establishments, files, importBatches, users } from '../db/schema/index';
import { UsageService } from '../telemetry/usage.service';
import { ImportRegistry } from './registry';
import { readGrid } from './xlsx';

export function detectFileSchoolType(
  grid: string[][],
  options?: unknown,
): SchoolType | null {
  // 1. Scan top rows (up to 12 rows) for Ministry header banner text
  const rowsToScan = grid.slice(0, 12);
  for (const row of rowsToScan) {
    for (const cell of row) {
      if (!cell || typeof cell !== 'string') continue;
      const norm = normalizeArabic(cell);
      if (
        norm.includes('ثانويه') ||
        norm.includes('ثانوي') ||
        norm.includes('الطور الثانوي') ||
        norm.includes('التعليم الثانوي')
      ) {
        return 'SECONDARY';
      }
      if (
        norm.includes('متوسطه') ||
        norm.includes('متوسط') ||
        norm.includes('الطور المتوسط') ||
        norm.includes('التعليم المتوسط')
      ) {
        return 'MIDDLE';
      }
      if (
        norm.includes('ابتدائيه') ||
        norm.includes('ابتدائي') ||
        norm.includes('الطور الابتدائي') ||
        norm.includes('التعليم الابتدائي')
      ) {
        return 'PRIMARY';
      }
    }
  }

  // 2. Check options.classCode if present
  if (options && typeof options === 'object' && 'classCode' in options) {
    const classCode = (options as { classCode?: unknown }).classCode;
    if (typeof classCode === 'string' && classCode.trim()) {
      const parsed = parseClassCode(classCode);
      if (parsed) {
        if (parsed.level.endsWith('AS')) return 'SECONDARY';
        if (parsed.level.endsWith('AM')) return 'MIDDLE';
        if (parsed.level.endsWith('AP')) return 'PRIMARY';
      }
    }
  }

  // 3. Scan data rows for recognized class codes, streams, or levels
  for (const row of grid.slice(0, 30)) {
    for (const cell of row) {
      if (!cell || typeof cell !== 'string') continue;
      const parsed = parseClassCode(cell);
      if (parsed) {
        if (parsed.level.endsWith('AS')) return 'SECONDARY';
        if (parsed.level.endsWith('AM')) return 'MIDDLE';
        if (parsed.level.endsWith('AP')) return 'PRIMARY';
      }
      const norm = normalizeArabic(cell).replace(/جدع/g, 'جذع');
      if (
        norm.includes('جذع مشترك') ||
        norm.includes('علوم تجريبيه') ||
        norm.includes('تقني رياضي') ||
        norm.includes('تسيير واقتصاد') ||
        norm.includes('اداب وفلسفه') ||
        norm.includes('لغات اجنبيه')
      ) {
        return 'SECONDARY';
      }
    }
  }

  return null;
}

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
    const { grid, def, schoolType } = await this.loadAndVerifyFile(scope, kind, fileId, options);

    const mergedOptions =
      schoolType && def.kind === 'STUDENTS'
        ? { schoolType, ...(typeof options === 'object' && options !== null ? options : {}) }
        : options;

    let parsedOptions: unknown = mergedOptions;
    if (def.optionsSchema) {
      const result = def.optionsSchema.safeParse(mergedOptions);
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
      def.kind === 'STUDENTS'
        ? new Set(['CLASS_MISSING'])
        : def.kind === 'GRADES'
          ? new Set(['SUBJECT_NOT_IN_CURRICULUM'])
          : new Set<string>();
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
    const { grid, def, schoolType } = await this.loadAndVerifyFile(scope, kind, fileId, options);

    if (scope.readOnly && !(scope.isPreviousYear && def.allowPreviousYear)) {
      throw new AppError(ErrorCode.YEAR_READ_ONLY);
    }

    const mergedOptions =
      schoolType && def.kind === 'STUDENTS'
        ? { schoolType, ...(typeof options === 'object' && options !== null ? options : {}) }
        : options;

    let parsedOptions: unknown = mergedOptions;
    if (def.optionsSchema) {
      const result = def.optionsSchema.safeParse(mergedOptions);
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
      def.kind === 'STUDENTS'
        ? new Set(['CLASS_MISSING'])
        : def.kind === 'GRADES'
          ? new Set(['SUBJECT_NOT_IN_CURRICULUM'])
          : new Set<string>();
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

  private async loadAndVerifyFile(
    scope: OwnerScope,
    kind: string,
    fileId: number,
    options?: unknown,
  ) {
    const [file] = await this.db.select().from(files).where(eq(files.id, fileId)).limit(1);

    if (!file || file.ownerUserId !== scope.adviserId || file.kind !== 'SPREADSHEET') {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const fullPath = path.resolve(this.env.STORAGE_DIR, file.storagePath);
    const buffer = await readFile(fullPath);
    const grid = await readGrid(buffer);
    const def = this.registry.get(kind);

    // Verify school type matches adviser establishment
    const [user] = await this.db
      .select({ schoolType: users.schoolType, establishmentId: users.establishmentId })
      .from(users)
      .where(eq(users.id, scope.adviserId))
      .limit(1);

    let expectedType: SchoolType | null = null;
    if (user?.establishmentId) {
      const [est] = await this.db
        .select({ schoolType: establishments.schoolType })
        .from(establishments)
        .where(eq(establishments.id, user.establishmentId))
        .limit(1);
      expectedType = est?.schoolType ?? null;
    }
    if (!expectedType) {
      expectedType = user?.schoolType ?? null;
    }

    const detectedType = detectFileSchoolType(grid, options);
    if (expectedType) {
      if (detectedType && detectedType !== expectedType) {
        throw new AppError(ErrorCode.FILE_SCHOOL_TYPE_MISMATCH, {
          expected: expectedType,
          detected: detectedType,
        });
      }
    }

    const schoolType = expectedType ?? detectedType ?? null;

    return { file, buffer, grid, def, schoolType };
  }
}
