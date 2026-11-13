import { Inject, Injectable } from '@nestjs/common';
import {
  type ImportColumn,
  normalizeName,
  parseClassCode,
  type RowIssue,
  studentImportColumns,
  type StudentImportRow,
  studentRowSchema,
} from '@oriachad/shared';
import { and, eq, isNull, or } from 'drizzle-orm';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { classes, enrollments, students } from '../db/schema/index';
import type { ApiImportDefinition, ImportContext } from '../imports/registry';
import { ClassesService } from './classes.service';

@Injectable()
export class StudentImportDef implements ApiImportDefinition<StudentImportRow> {
  readonly kind = 'STUDENTS';
  readonly columns: ImportColumn[] = studentImportColumns;
  readonly rowSchema = studentRowSchema;
  readonly allowPreviousYear = false;

  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly classesService: ClassesService,
  ) {}

  async resolve(
    rows: Array<{ row: number; value: StudentImportRow }>,
    ctx: ImportContext,
  ): Promise<RowIssue[]> {
    const existingClasses = await this.db
      .select({ code: classes.code })
      .from(classes)
      .where(
        and(
          eq(classes.adviserId, ctx.scope.adviserId),
          eq(classes.schoolYearId, ctx.scope.yearId),
          isNull(classes.archivedAt),
        ),
      );
    const existingCodes = new Set(existingClasses.map((c) => c.code));

    const seenMissing = new Set<string>();
    const issues: RowIssue[] = [];

    // Two rows that are the same name and birth date cannot be told apart unless both carry
    // different Ministry ids: never merge them silently, ask the adviser to fix the file.
    const seenByKey = new Map<string, Array<string | null>>();
    for (const r of rows) {
      const key = `${normalizeName(r.value.fullName)}|${r.value.birthDate}`;
      const matricule = r.value.matricule?.trim() || null;
      const earlier = seenByKey.get(key) ?? [];
      const sameStudent = earlier.some((m) => !(m && matricule && m !== matricule));
      if (sameStudent) {
        issues.push({ row: r.row, column: 'fullName', code: 'DUPLICATE_STUDENT', value: r.value.fullName });
      }
      seenByKey.set(key, [...earlier, matricule]);
    }

    for (const r of rows) {
      const rawLabel = r.value.classLabel;
      const parsed = parseClassCode(rawLabel);
      const code = parsed?.code ?? rawLabel.trim();

      if (!existingCodes.has(code)) {
        if (!seenMissing.has(code)) {
          seenMissing.add(code);
          issues.push({
            row: r.row,
            column: 'classLabel',
            code: 'CLASS_MISSING',
            value: code,
          });
        }
      }
    }

    return issues;
  }

  async commit(
    rows: StudentImportRow[],
    ctx: ImportContext & { tx: Database },
  ): Promise<{ committed: number }> {
    const codeByLabel = new Map<string, string>();
    for (const r of rows) {
      const rawLabel = r.classLabel;
      if (!codeByLabel.has(rawLabel)) {
        const parsed = parseClassCode(rawLabel);
        codeByLabel.set(rawLabel, parsed?.code ?? rawLabel.trim());
      }
    }
    const uniqueCodes = [...new Set(codeByLabel.values())];

    const classMap = await this.classesService.ensureClasses(ctx.tx, ctx.scope, uniqueCodes);

    let count = 0;
    for (const r of rows) {
      const matricule = r.matricule?.trim() || null;
      const fullName = r.fullName.trim();
      const normalized = normalizeName(fullName);
      const birthDate = r.birthDate;
      const sex = r.sex;
      const code = codeByLabel.get(r.classLabel)!;
      const classId = classMap.get(code)!;
      const repeating = r.repeating ?? false;

      let existingStudent: { id: number } | undefined;
      if (matricule) {
        const [byMatricule] = await ctx.tx
          .select({ id: students.id })
          .from(students)
          .where(
            and(
              eq(students.adviserId, ctx.scope.adviserId),
              eq(students.matricule, matricule),
            ),
          );
        existingStudent = byMatricule;
      }

      if (!existingStudent) {
        const [byNameBirth] = await ctx.tx
          .select({ id: students.id })
          .from(students)
          .where(
            and(
              eq(students.adviserId, ctx.scope.adviserId),
              eq(students.normalizedName, normalized),
              eq(students.birthDate, birthDate),
              // Twins: a student with another Ministry id is somebody else.
              matricule ? or(isNull(students.matricule), eq(students.matricule, matricule)) : undefined,
            ),
          );
        existingStudent = byNameBirth;
      }

      let studentId: number;
      if (existingStudent) {
        studentId = existingStudent.id;
        // Listed again by the Ministry: the student is back (a removed or transferred one is active again).
        await ctx.tx
          .update(students)
          .set({ ...(matricule ? { matricule } : {}), status: 'ACTIVE', leftOn: null })
          .where(eq(students.id, studentId));
      } else {
        const [inserted] = await ctx.tx
          .insert(students)
          .values({
            adviserId: ctx.scope.adviserId,
            matricule,
            fullName,
            normalizedName: normalized,
            birthDate,
            sex,
            status: 'ACTIVE',
          })
          .returning();
        studentId = inserted!.id;
      }

      const [existingEnrollment] = await ctx.tx
        .select({ id: enrollments.id })
        .from(enrollments)
        .where(
          and(
            eq(enrollments.studentId, studentId),
            eq(enrollments.schoolYearId, ctx.scope.yearId),
          ),
        );

      if (existingEnrollment) {
        await ctx.tx
          .update(enrollments)
          .set({
            classId,
            repeating,
          })
          .where(eq(enrollments.id, existingEnrollment.id));
      } else {
        await ctx.tx
          .insert(enrollments)
          .values({
            studentId,
            schoolYearId: ctx.scope.yearId,
            classId,
            repeating,
          });
      }
      count++;
    }

    return { committed: count };
  }
}
