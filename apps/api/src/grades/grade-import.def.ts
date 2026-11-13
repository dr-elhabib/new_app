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
  type RowIssue,
} from '@oriachad/shared';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { enrollments, grades } from '../db/schema/index';
import type { ApiImportDefinition, ImportContext } from '../imports/registry';
import { ClassesService } from '../students/classes.service';
import { resolveSubject } from '../subjects/subject-resolver';
import { GradesService } from './grades.service';
import { MatchingService } from './matching.service';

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

    // Two rows that are the same name and birth date would both land on one student: never silently.
    const seenKeys = new Map<string, Array<string | null>>();
    for (const r of rows) {
      const key = `${normalizeName(r.value.fullName)}|${r.value.birthDate}`;
      const matricule = r.value.matricule?.trim() || null;
      const earlier = seenKeys.get(key) ?? [];
      if (earlier.some((m) => !(m && matricule && m !== matricule))) {
        issues.push({ row: r.row, column: 'fullName', code: 'DUPLICATE_STUDENT', value: r.value.fullName });
      }
      seenKeys.set(key, [...earlier, matricule]);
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
  ): Promise<{ committed: number }> {
    const options = ctx.options!;
    await this.gradesService.assertUnlocked(ctx.scope, options.term, ctx.tx);

    // Ensure class exists
    const classMap = await this.classesService.ensureClasses(ctx.tx, ctx.scope, [
      options.classCode,
    ]);
    const classId = classMap.get(options.classCode)!;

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

    // Match all students
    const matchMap = await this.matchingService.match(
      ctx.scope,
      rows.map((v, i) => ({ row: i + 1, value: v })),
      ctx.tx,
    );

    let count = 0;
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

      count++;
    }

    return { committed: count };
  }
}
