import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  desireFixedColumns,
  type DesireImportOptions,
  desireImportOptionsSchema,
  type DesireImportRow,
  desireRowSchema,
  ErrorCode,
  extractDesireRowDynamic,
  type ImportColumn,
  matchOptionName,
  normalizeName,
  type RowIssue,
  type SpecialtyNotice,
  validateDesireWishes,
} from '@oriachad/shared';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import type { ApiImportDefinition, ImportContext } from '../imports/registry';
import { type ClassStudentRow, DesiresRepository } from './desires.repository';
import { DesiresService } from './desires.service';

function findStudentMatch(
  students: ClassStudentRow[],
  fullName: string,
  birthDate?: string,
): { studentId: number | null; code?: 'STUDENT_NOT_FOUND' | 'AMBIGUOUS_STUDENT' } {
  const norm = normalizeName(fullName);
  const byName = students.filter((s) => normalizeName(s.studentNameAr) === norm);
  if (byName.length === 0) {
    return { studentId: null, code: 'STUDENT_NOT_FOUND' };
  }
  if (byName.length === 1) {
    return { studentId: byName[0]!.studentId };
  }
  if (birthDate) {
    const byBirth = byName.filter((s) => s.birthDate === birthDate);
    if (byBirth.length === 1) {
      return { studentId: byBirth[0]!.studentId };
    }
  }
  return { studentId: null, code: 'AMBIGUOUS_STUDENT' };
}

@Injectable()
export class DesiresImportDef
  implements ApiImportDefinition<DesireImportRow, DesireImportOptions>
{
  readonly kind = 'DESIRES';
  readonly allowPreviousYear = false;
  readonly optionsSchema = desireImportOptionsSchema;
  readonly columns: ImportColumn[] = desireFixedColumns;
  readonly rowSchema = desireRowSchema;
  readonly extractDynamic = extractDesireRowDynamic;

  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly repo: DesiresRepository,
    private readonly desiresService: DesiresService,
  ) {}

  async resolve(
    rows: Array<{ row: number; value: DesireImportRow }>,
    ctx: ImportContext<DesireImportOptions>,
  ): Promise<RowIssue[]> {
    const classId = ctx.options?.classId;
    if (!classId) {
      throw new AppError(ErrorCode.VALIDATION, { field: 'options.classId' });
    }

    const classCtx = await this.desiresService.getClassContext(this.db, ctx.scope, classId);
    const allowedIds = new Set(classCtx.allowedOptions.map((o) => o.id));
    const seenStudentIds = new Set<number>();
    const issues: RowIssue[] = [];

    for (const r of rows) {
      const match = findStudentMatch(classCtx.students, r.value.fullName, r.value.birthDate);
      if (!match.studentId) {
        issues.push({
          row: r.row,
          column: 'fullName',
          code: match.code ?? 'STUDENT_NOT_FOUND',
          value: r.value.fullName,
        });
      } else if (seenStudentIds.has(match.studentId)) {
        issues.push({
          row: r.row,
          column: 'fullName',
          code: 'DUPLICATE_STUDENT',
          value: r.value.fullName,
        });
      } else {
        seenStudentIds.add(match.studentId);
      }

      const mappedWishes: Array<{ rank: number; optionId: number }> = [];
      let hasUnknownOption = false;
      for (const w of r.value.wishes) {
        const optionId = matchOptionName(w.rawOption, classCtx.allowedOptions);
        if (optionId === null) {
          hasUnknownOption = true;
          issues.push({
            row: r.row,
            column: `الرغبة ${w.rank}`,
            code: 'UNKNOWN_OPTION',
            value: w.rawOption,
          });
        } else {
          mappedWishes.push({ rank: w.rank, optionId });
        }
      }

      if (!hasUnknownOption && mappedWishes.length > 0) {
        const errCode = validateDesireWishes(mappedWishes, allowedIds);
        if (errCode) {
          issues.push({
            row: r.row,
            column: 'wishes',
            code: errCode,
          });
        }
      }
    }

    return issues;
  }

  async commit(
    rows: DesireImportRow[],
    ctx: ImportContext<DesireImportOptions> & { tx: Database },
  ): Promise<{ committed: number; notices?: SpecialtyNotice[] }> {
    const classId = ctx.options?.classId;
    if (!classId) {
      throw new AppError(ErrorCode.VALIDATION, { field: 'options.classId' });
    }

    const classCtx = await this.desiresService.getClassContext(ctx.tx, ctx.scope, classId);
    const allowedIds = new Set(classCtx.allowedOptions.map((o) => o.id));

    const targetStudentIds: number[] = [];
    const rowsToInsert: Array<{ studentId: number; rank: number; optionId: number }> = [];

    for (const r of rows) {
      const match = findStudentMatch(classCtx.students, r.fullName, r.birthDate);
      if (!match.studentId) {
        throw new AppError(ErrorCode.VALIDATION, { field: 'fullName' });
      }

      const mappedWishes: Array<{ rank: number; optionId: number }> = [];
      for (const w of r.wishes) {
        const optionId = matchOptionName(w.rawOption, classCtx.allowedOptions);
        if (optionId === null) {
          throw new AppError(ErrorCode.VALIDATION, { field: 'wishes' });
        }
        mappedWishes.push({ rank: w.rank, optionId });
      }

      const errCode = validateDesireWishes(mappedWishes, allowedIds);
      if (errCode) {
        throw new AppError(ErrorCode.VALIDATION, { field: 'wishes', details: { code: errCode } });
      }

      targetStudentIds.push(match.studentId);
      for (const w of mappedWishes) {
        rowsToInsert.push({
          studentId: match.studentId,
          rank: w.rank,
          optionId: w.optionId,
        });
      }
    }

    await this.repo.replaceStudentDesires(ctx.tx, ctx.scope, targetStudentIds, rowsToInsert, {
      source: 'IMPORT',
    });
    return { committed: targetStudentIds.length };
  }
}
