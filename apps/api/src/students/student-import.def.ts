import { Inject, Injectable } from '@nestjs/common';
import {
  type ImportColumn,
  normalizeName,
  parseClassCode,
  type RowIssue,
  type SpecialtyNotice,
  studentImportColumns,
  type StudentImportRow,
  studentRowSchema,
} from '@oriachad/shared';
import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { classes, enrollments, students } from '../db/schema/index';
import type { ApiImportDefinition, ImportContext } from '../imports/registry';
import { ClassSpecialtyService } from './class-specialty.service';
import { ClassesService } from './classes.service';

@Injectable()
export class StudentImportDef implements ApiImportDefinition<StudentImportRow> {
  readonly kind = 'STUDENTS';
  readonly columns: ImportColumn[] = studentImportColumns;
  readonly rowSchema = studentRowSchema;
  readonly allowPreviousYear = false;
  readonly optionsSchema = z
    .object({
      schoolType: z.enum(['PRIMARY', 'MIDDLE', 'SECONDARY']).optional(),
    })
    .optional();

  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly classesService: ClassesService,
    private readonly classSpecialty: ClassSpecialtyService,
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

    const seenByKey = new Set<string>();
    for (const r of rows) {
      const key = `${normalizeName(r.value.fullName)}|${r.value.birthDate}`;
      if (seenByKey.has(key)) {
        issues.push({ row: r.row, column: 'fullName', code: 'DUPLICATE_STUDENT', value: r.value.fullName });
      }
      seenByKey.add(key);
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
  ): Promise<{ committed: number; notices: SpecialtyNotice[] }> {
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
    const entries = Array.from(codeByLabel.entries()).flatMap(([rawLabel, code]) => {
      const classId = classMap.get(code);
      return classId === undefined ? [] : [{ classId, rawLabel }];
    });
    const notices = await this.classSpecialty.resolveForClasses(ctx.tx, ctx.scope, entries);

    let count = 0;
    for (const r of rows) {
      const fullName = r.fullName.trim();
      const normalized = normalizeName(fullName);
      const birthDate = r.birthDate;
      const sex = r.sex;
      const code = codeByLabel.get(r.classLabel)!;
      const classId = classMap.get(code)!;
      const repeating = r.repeating ?? false;

      const [existingStudent] = await ctx.tx
        .select({ id: students.id })
        .from(students)
        .where(
          and(
            eq(students.adviserId, ctx.scope.adviserId),
            eq(students.normalizedName, normalized),
            eq(students.birthDate, birthDate),
          ),
        );

      let studentId: number;
      if (existingStudent) {
        studentId = existingStudent.id;
        const studentUpdates: Record<string, unknown> = { status: 'ACTIVE', leftOn: null };
        if (r.firstName !== undefined) studentUpdates.firstName = r.firstName;
        if (r.lastName !== undefined) studentUpdates.lastName = r.lastName;
        if (r.placeOfBirth !== undefined) studentUpdates.placeOfBirth = r.placeOfBirth;
        if (r.isFatherOrphan !== undefined) studentUpdates.isFatherOrphan = r.isFatherOrphan;
        if (r.isMotherOrphan !== undefined) studentUpdates.isMotherOrphan = r.isMotherOrphan;
        if (r.isFatherOrphan !== undefined || r.isMotherOrphan !== undefined) {
          studentUpdates.isOrphan = Boolean(r.isFatherOrphan || r.isMotherOrphan);
        }
        if (r.isNeedy !== undefined) studentUpdates.isNeedy = r.isNeedy;
        if (r.fatherProfession !== undefined) studentUpdates.fatherProfession = r.fatherProfession;
        if (r.motherProfession !== undefined) studentUpdates.motherProfession = r.motherProfession;
        if (r.tutorName !== undefined) studentUpdates.tutorName = r.tutorName;
        if (r.tutorPhone !== undefined) studentUpdates.tutorPhone = r.tutorPhone;
        if (r.tutorEmail !== undefined) studentUpdates.tutorEmail = r.tutorEmail;
        if (r.hasChronicDisease !== undefined) studentUpdates.hasChronicDisease = r.hasChronicDisease;

        await ctx.tx
          .update(students)
          .set(studentUpdates)
          .where(eq(students.id, studentId));
      } else {
        const isFatherOrphan = r.isFatherOrphan ?? false;
        const isMotherOrphan = r.isMotherOrphan ?? false;
        const isOrphan = isFatherOrphan || isMotherOrphan;

        const [inserted] = await ctx.tx
          .insert(students)
          .values({
            adviserId: ctx.scope.adviserId,
            firstName: r.firstName ?? null,
            lastName: r.lastName ?? null,
            fullName,
            normalizedName: normalized,
            birthDate,
            sex,
            status: 'ACTIVE',
            placeOfBirth: r.placeOfBirth ?? null,
            isFatherOrphan,
            isMotherOrphan,
            isOrphan,
            isNeedy: r.isNeedy ?? false,
            fatherProfession: r.fatherProfession ?? null,
            motherProfession: r.motherProfession ?? null,
            tutorName: r.tutorName ?? null,
            tutorPhone: r.tutorPhone ?? null,
            tutorEmail: r.tutorEmail ?? null,
            hasChronicDisease: r.hasChronicDisease ?? false,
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

      const enrollmentFields: Record<string, unknown> = {
        classId,
        repeating,
      };
      if (r.schoolingSystem !== undefined) enrollmentFields.schoolingSystem = r.schoolingSystem;
      if (r.repeatCount !== undefined) enrollmentFields.repeatCount = r.repeatCount;

      if (existingEnrollment) {
        await ctx.tx
          .update(enrollments)
          .set(enrollmentFields)
          .where(eq(enrollments.id, existingEnrollment.id));
      } else {
        await ctx.tx
          .insert(enrollments)
          .values({
            studentId,
            schoolYearId: ctx.scope.yearId,
            classId,
            repeating,
            schoolingSystem: r.schoolingSystem ?? 'EXTERNAL',
            repeatCount: r.repeatCount ?? 0,
          });
      }
      count++;
    }

    return { committed: count, notices };
  }
}
