import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  ErrorCode,
  normalizeName,
  type RemoveStudentInput,
  type StudentDetail,
  type StudentSearchResult,
  type StudentStatus,
  type UpdateStudentInput,
} from '@oriachad/shared';
import { and, desc, eq, ilike, or, sql } from 'drizzle-orm';
import type { OwnerScope } from '../access/scope';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { classes, enrollments, schoolYears, students } from '../db/schema/index';

@Injectable()
export class StudentsService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async list(
    scope: OwnerScope,
    query: {
      classId?: number;
      q?: string;
      status?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.max(1, Math.min(100, Number(query.limit || 50)));
    const offset = (page - 1) * limit;

    const conditions = [eq(students.adviserId, scope.adviserId)];

    if (query.status) {
      conditions.push(eq(students.status, query.status as StudentStatus));
    }

    if (query.classId) {
      conditions.push(eq(enrollments.classId, Number(query.classId)));
    }

    if (query.q) {
      const q = query.q.trim();
      const normQ = normalizeName(q);
      conditions.push(
        or(
          ilike(students.fullName, `%${q}%`),
          ilike(students.matricule, `%${q}%`),
          ilike(students.normalizedName, `%${normQ}%`),
        )!,
      );
    }

    const rows = await this.db
      .select({
        id: students.id,
        matricule: students.matricule,
        fullName: students.fullName,
        birthDate: students.birthDate,
        sex: students.sex,
        status: students.status,
        classId: enrollments.classId,
        classCode: classes.code,
        repeating: enrollments.repeating,
      })
      .from(students)
      .leftJoin(
        enrollments,
        and(
          eq(enrollments.studentId, students.id),
          eq(enrollments.schoolYearId, scope.yearId),
        ),
      )
      .leftJoin(classes, eq(classes.id, enrollments.classId))
      .where(and(...conditions))
      .orderBy(students.fullName)
      .limit(limit)
      .offset(offset);

    const [countRow] = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(students)
      .leftJoin(
        enrollments,
        and(
          eq(enrollments.studentId, students.id),
          eq(enrollments.schoolYearId, scope.yearId),
        ),
      )
      .where(and(...conditions));

    return {
      items: rows.map((r) => ({
        id: r.id,
        matricule: r.matricule,
        fullName: r.fullName,
        birthDate: r.birthDate,
        sex: r.sex,
        classId: r.classId,
        classCode: r.classCode,
        repeating: r.repeating ?? false,
        status: r.status,
      })),
      total: Number(countRow?.count ?? 0),
    };
  }

  /** Quick search for the home page: 2+ characters, normalized name or matricule, 10 rows. */
  async search(scope: OwnerScope, q: string): Promise<StudentSearchResult[]> {
    const term = q.trim();
    if (term.length < 2) return [];
    const normalized = normalizeName(term);
    const rows = await this.db
      .select({
        id: students.id,
        fullName: students.fullName,
        matricule: students.matricule,
        classId: enrollments.classId,
        classCode: classes.code,
        status: students.status,
      })
      .from(students)
      .leftJoin(
        enrollments,
        and(
          eq(enrollments.studentId, students.id),
          eq(enrollments.schoolYearId, scope.yearId),
        ),
      )
      .leftJoin(classes, eq(classes.id, enrollments.classId))
      .where(
        and(
          eq(students.adviserId, scope.adviserId),
          or(
            ilike(students.normalizedName, `%${normalized}%`),
            ilike(students.fullName, `%${term}%`),
            ilike(students.matricule, `%${term}%`),
          ),
        ),
      )
      .orderBy(students.fullName)
      .limit(10);
    return rows;
  }

  async get(scope: OwnerScope, id: number): Promise<StudentDetail> {    const [student] = await this.db
      .select()
      .from(students)
      .where(
        and(
          eq(students.id, id),
          eq(students.adviserId, scope.adviserId),
        ),
      );

    if (!student) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const [currentEnr] = await this.db
      .select({
        classId: enrollments.classId,
        classCode: classes.code,
        repeating: enrollments.repeating,
      })
      .from(enrollments)
      .innerJoin(classes, eq(classes.id, enrollments.classId))
      .where(
        and(
          eq(enrollments.studentId, id),
          eq(enrollments.schoolYearId, scope.yearId),
        ),
      );

    const history = await this.db
      .select({
        id: enrollments.id,
        schoolYearId: enrollments.schoolYearId,
        yearName: schoolYears.label,
        classId: enrollments.classId,
        classCode: classes.code,
        repeating: enrollments.repeating,
      })
      .from(enrollments)
      .innerJoin(schoolYears, eq(schoolYears.id, enrollments.schoolYearId))
      .innerJoin(classes, eq(classes.id, enrollments.classId))
      .where(eq(enrollments.studentId, id))
      .orderBy(desc(schoolYears.startsOn));

    return {
      id: student.id,
      matricule: student.matricule,
      fullName: student.fullName,
      birthDate: student.birthDate,
      sex: student.sex,
      classId: currentEnr?.classId ?? null,
      classCode: currentEnr?.classCode ?? null,
      repeating: currentEnr?.repeating ?? false,
      status: student.status,
      specialNeeds: student.specialNeeds,
      healthNotes: student.healthNotes,
      isOrphan: student.isOrphan,
      leftOn: student.leftOn,
      enrollments: history,
    };
  }

  async update(scope: OwnerScope, id: number, input: UpdateStudentInput) {
    await this.get(scope, id);
    const updates: Record<string, unknown> = {};
    if (input.fullName !== undefined) {
      updates.fullName = input.fullName;
      updates.normalizedName = normalizeName(input.fullName);
    }
    if (input.matricule !== undefined) updates.matricule = input.matricule;
    if (input.birthDate !== undefined) updates.birthDate = input.birthDate;
    if (input.sex !== undefined) updates.sex = input.sex;
    if (input.specialNeeds !== undefined) updates.specialNeeds = input.specialNeeds;
    if (input.healthNotes !== undefined) updates.healthNotes = input.healthNotes;
    if (input.isOrphan !== undefined) updates.isOrphan = input.isOrphan;

    if (Object.keys(updates).length > 0) {
      await this.db
        .update(students)
        .set(updates)
        .where(
          and(
            eq(students.id, id),
            eq(students.adviserId, scope.adviserId),
          ),
        );
    }
    return this.get(scope, id);
  }

  async changeClass(scope: OwnerScope, studentId: number, classId: number) {
    await this.get(scope, studentId);

    const [cls] = await this.db
      .select({ id: classes.id })
      .from(classes)
      .where(
        and(
          eq(classes.id, classId),
          eq(classes.adviserId, scope.adviserId),
          eq(classes.schoolYearId, scope.yearId),
        ),
      );

    if (!cls) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const [existingEnr] = await this.db
      .select({ id: enrollments.id })
      .from(enrollments)
      .where(
        and(
          eq(enrollments.studentId, studentId),
          eq(enrollments.schoolYearId, scope.yearId),
        ),
      );

    if (existingEnr) {
      await this.db
        .update(enrollments)
        .set({ classId })
        .where(eq(enrollments.id, existingEnr.id));
    } else {
      await this.db
        .insert(enrollments)
        .values({
          studentId,
          schoolYearId: scope.yearId,
          classId,
          repeating: false,
        });
    }

    return { ok: true };
  }

  async remove(scope: OwnerScope, studentId: number, input: RemoveStudentInput) {
    await this.get(scope, studentId);

    await this.db
      .update(students)
      .set({
        status: input.kind,
        leftOn: input.leftOn,
      })
      .where(
        and(
          eq(students.id, studentId),
          eq(students.adviserId, scope.adviserId),
        ),
      );

    return { ok: true };
  }

  async restore(scope: OwnerScope, studentId: number) {
    const student = await this.get(scope, studentId);
    if (student.status === 'ACTIVE') {
      throw new AppError(ErrorCode.STUDENT_ALREADY_ACTIVE);
    }

    await this.db
      .update(students)
      .set({
        status: 'ACTIVE',
        leftOn: null,
      })
      .where(
        and(
          eq(students.id, studentId),
          eq(students.adviserId, scope.adviserId),
        ),
      );

    return { ok: true };
  }
}
