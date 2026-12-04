import { Inject, Injectable } from '@nestjs/common';
import {
  extractGradeRowDynamic,
  GRADE_IGNORE_COLUMN,
  gradeFixedColumns,
  gradeImportOptionsSchema,
  type GradeImportOptions,
  type GradeImportRow,
  gradeRowSchema,
  type ImportColumn,
  normalizeName,
  parseClassCode,
  type RowIssue,
  type SpecialtyNotice,
} from '@oriachad/shared';
import { and, eq, isNull } from 'drizzle-orm';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { curriculum, enrollments, grades, levels, streams } from '../db/schema/index';
import type { ApiImportDefinition, ImportContext } from '../imports/registry';
import { ClassSpecialtyService } from '../students/class-specialty.service';
import { ClassesService } from '../students/classes.service';
import { resolveSubject } from '../subjects/subject-resolver';
import { GradesService } from './grades.service';
import { MatchingService } from './matching.service';

async function getCurriculumCodes(
  db: Database,
  level: string,
  stream: string | null,
): Promise<Set<string> | null> {
  const [levelRow] = await db
    .select({ id: levels.id, schoolType: levels.schoolType })
    .from(levels)
    .where(eq(levels.code, level));
  if (!levelRow) return null;
  if (levelRow.schoolType === 'SECONDARY' && !stream) return null;

  let streamId: number | null = null;
  if (stream) {
    const [streamRow] = await db
      .select({ id: streams.id })
      .from(streams)
      .where(eq(streams.code, stream));
    if (!streamRow) return null;
    streamId = streamRow.id;
  }

  const rows = await db
    .select({ subjectCode: curriculum.subjectCode })
    .from(curriculum)
    .where(
      and(
        eq(curriculum.levelId, levelRow.id),
        streamId ? eq(curriculum.streamId, streamId) : isNull(curriculum.streamId),
      ),
    );

  return rows.length > 0 ? new Set(rows.map((r) => r.subjectCode)) : null;
}

@Injectable()
export class GradeImportDef implements ApiImportDefinition<GradeImportRow, GradeImportOptions> {
  readonly kind = 'GRADES';
  readonly allowPreviousYear = true;
  readonly optionsSchema = gradeImportOptionsSchema;
  readonly columns: ImportColumn[] = gradeFixedColumns;
  readonly rowSchema = gradeRowSchema;
  readonly extractDynamic = extractGradeRowDynamic;

  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly matchingService: MatchingService,
    private readonly gradesService: GradesService,
    private readonly classesService: ClassesService,
    private readonly classSpecialty: ClassSpecialtyService,
  ) {}

  async resolve(
    rows: Array<{ row: number; value: GradeImportRow }>,
    ctx: ImportContext<GradeImportOptions>,
  ): Promise<RowIssue[]> {
    const issues: RowIssue[] = [];

    // 1. Resolve subject headers
    const subjectHeaders = new Set<string>();
    for (const r of rows) {
      for (const h of Object.keys(r.value.marks)) {
        subjectHeaders.add(h);
      }
    }

    const resolvedSubjects = new Map<string, string>();
    for (const header of subjectHeaders) {
      const code = await resolveSubject(header, ctx.scope.adviserId, ctx.aliases, this.db);
      if (!code) {
        issues.push({
          row: 1,
          column: 'subject',
          code: 'SUBJECT_UNKNOWN',
          value: header,
        });
      } else {
        resolvedSubjects.set(header, code);
      }
    }

    // 1b. Check resolved subjects against curriculum
    const classCode = ctx.options?.classCode;
    let curriculumCodes: Set<string> | null = null;
    if (classCode) {
      const parsed = parseClassCode(classCode);
      if (parsed) {
        curriculumCodes = await getCurriculumCodes(this.db, parsed.level, parsed.stream);
        if (curriculumCodes) {
          for (const [header, code] of resolvedSubjects) {
            if (code !== GRADE_IGNORE_COLUMN && !curriculumCodes.has(code)) {
              issues.push({
                row: 1,
                column: header,
                code: 'SUBJECT_NOT_IN_CURRICULUM',
                value: code,
              });
            }
          }
        }
      }
    }

    // 2. Validate marks in each row
    for (const r of rows) {
      for (const [header, markData] of Object.entries(r.value.marks)) {
        if (resolvedSubjects.get(header) === GRADE_IGNORE_COLUMN) continue;
        const error = (markData as { error?: string }).error;
        if (error === 'INVALID_MARK') {
          issues.push({
            row: r.row,
            column: header,
            code: 'INVALID_MARK',
            value: String((markData as { raw?: unknown }).raw ?? ''),
          });
        }
        if (error === 'MARK_OUT_OF_RANGE') {
          const raw = (markData as { raw?: unknown }).raw;
          issues.push({
            row: r.row,
            column: header,
            code: 'MARK_OUT_OF_RANGE',
            value: String(raw ?? ''),
          });
        }
      }
    }

    // 2b. The official term average, when the sheet has one (decision D1)
    for (const r of rows) {
      const average = r.value.termAverage;
      if (!average?.error) continue;
      issues.push({
        row: r.row,
        column: 'termAverage',
        code: average.error === 'MARK_OUT_OF_RANGE' ? 'AVERAGE_OUT_OF_RANGE' : 'INVALID_AVERAGE',
        value: String(average.raw ?? ''),
      });
    }

    const seenKeys = new Set<string>();
    for (const r of rows) {
      const key = `${normalizeName(r.value.fullName)}|${r.value.birthDate}`;
      if (seenKeys.has(key)) {
        issues.push({ row: r.row, column: 'fullName', code: 'DUPLICATE_STUDENT', value: r.value.fullName });
      }
      seenKeys.add(key);
    }

    // 3. Student identity matching
    const matchMap = await this.matchingService.match(ctx.scope, rows);
    for (const r of rows) {
      const match = matchMap.get(r.row);
      if (match?.kind === 'UNMATCHED') {
        issues.push({
          row: r.row,
          column: 'fullName',
          code: 'STUDENT_UNMATCHED',
          value: r.value.fullName,
          candidates: match.candidates,
        });
      }
    }

    return issues;
  }

  async commit(
    rows: GradeImportRow[],
    ctx: ImportContext<GradeImportOptions> & { tx: Database },
  ): Promise<{ committed: number; notices: SpecialtyNotice[] }> {
    const options = ctx.options!;
    await this.gradesService.assertUnlocked(ctx.scope, options.term, ctx.tx);

    // Ensure class exists
    const classMap = await this.classesService.ensureClasses(ctx.tx, ctx.scope, [
      options.classCode,
    ]);
    const classId = classMap.get(options.classCode)!;
    const notices = await this.classSpecialty.resolveForClasses(ctx.tx, ctx.scope, [
      { classId, rawLabel: options.classCode },
    ]);

    // Resolve subject headers to subject codes
    const subjectHeaders = new Set<string>();
    for (const r of rows) {
      for (const h of Object.keys(r.marks)) {
        subjectHeaders.add(h);
      }
    }

    const resolvedSubjects = new Map<string, string>();
    for (const header of subjectHeaders) {
      const code = await resolveSubject(header, ctx.scope.adviserId, ctx.aliases, ctx.tx);
      if (code) {
        resolvedSubjects.set(header, code);
      }
    }

    // Build curriculum filter
    let curriculumCodes: Set<string> | null = null;
    const parsed = parseClassCode(options.classCode);
    if (parsed) {
      curriculumCodes = await getCurriculumCodes(ctx.tx, parsed.level, parsed.stream);
    }

    // Match all students
    const matchMap = await this.matchingService.match(
      ctx.scope,
      rows.map((v, i) => ({ row: i + 1, value: v })),
      ctx.tx,
    );

    let count = 0;
    const averages: Array<{ studentId: number; classId: number; value: number | null }> = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i]!;
      const match = matchMap.get(i + 1);
      if (!match || match.kind === 'SKIP' || match.kind === 'UNMATCHED') {
        continue;
      }

      const studentId = match.studentId;

      // Upsert enrollment if student has no enrollment in this year
      const [existingEnr] = await ctx.tx
        .select({ id: enrollments.id })
        .from(enrollments)
        .where(
          and(
            eq(enrollments.studentId, studentId),
            eq(enrollments.schoolYearId, ctx.scope.yearId),
          ),
        );

      if (!existingEnr) {
        await ctx.tx.insert(enrollments).values({
          studentId,
          classId,
          schoolYearId: ctx.scope.yearId,
          repeating: r.repeating ?? false,
        });
      }

      // Upsert grades
      for (const [header, markData] of Object.entries(r.marks)) {
        const subjectCode = resolvedSubjects.get(header);
        if (!subjectCode || subjectCode === GRADE_IGNORE_COLUMN) continue;
        if (curriculumCodes && !curriculumCodes.has(subjectCode)) continue;

        await ctx.tx
          .insert(grades)
          .values({
            adviserId: ctx.scope.adviserId,
            schoolYearId: ctx.scope.yearId,
            term: options.term,
            studentId,
            classId,
            subjectCode,
            mark: markData.mark !== null ? String(markData.mark) : null,
            isAbsent: markData.isAbsent,
          })
          .onConflictDoUpdate({
            target: [grades.studentId, grades.schoolYearId, grades.term, grades.subjectCode],
            set: {
              mark: markData.mark !== null ? String(markData.mark) : null,
              isAbsent: markData.isAbsent,
              classId,
              updatedAt: new Date(),
            },
          });
      }

      // A sheet without an average column leaves stored averages alone; a blank cell clears one.
      if (r.termAverage) {
        averages.push({ studentId, classId, value: r.termAverage.mark });
      }

      count++;
    }

    await this.gradesService.saveTermAverages(
      ctx.tx,
      ctx.scope,
      options.term,
      averages,
      'IMPORTED',
      null,
    );

    return { committed: count, notices };
  }
}
