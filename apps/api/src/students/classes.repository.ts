import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  type ClassDetail,
  type ClassRow,
  ErrorCode,
  formatClassCodeAr,
  parseClassCode,
  type SchoolSlot,
} from '@oriachad/shared';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { OwnerScope } from '../access/scope';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import {
  classes,
  enrollments,
  levels,
  professorAssignments,
  professors,
  specialties,
  streams,
  students,
} from '../db/schema/index';

function toSpecialtyFields(row: {
  specialtyId: number | null;
  specialtyNameAr: string | null;
  pendingSpecialtyId: number | null;
  pendingSpecialtyNameAr: string | null;
}): Pick<ClassRow, 'specialtyId' | 'specialtyNameAr' | 'pendingSpecialty'> {
  return {
    specialtyId: row.specialtyId,
    specialtyNameAr: row.specialtyNameAr ?? null,
    pendingSpecialty:
      row.pendingSpecialtyId !== null && row.pendingSpecialtyNameAr !== null
        ? { id: row.pendingSpecialtyId, nameAr: row.pendingSpecialtyNameAr }
        : null,
  };
}

@Injectable()
export class ClassesRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async ensureClasses(
    executor: Executor,
    scope: OwnerScope,
    codes: string[],
  ): Promise<Map<string, number>> {
    const codeMap = new Map<string, number>();
    if (codes.length === 0) return codeMap;

    const existing = await executor
      .select({ id: classes.id, code: classes.code })
      .from(classes)
      .where(and(eq(classes.adviserId, scope.adviserId), eq(classes.schoolYearId, scope.yearId)));

    for (const c of existing) codeMap.set(c.code, c.id);

    for (const code of codes) {
      if (!codeMap.has(code)) {
        const parsed = parseClassCode(code);
        if (!parsed) throw new AppError(ErrorCode.VALIDATION);

        const [levelRow] = await executor
          .select({ id: levels.id, schoolType: levels.schoolType })
          .from(levels)
          .where(eq(levels.code, parsed.level));
        if (!levelRow) throw new AppError(ErrorCode.VALIDATION);

        let streamId: number | null = null;
        if (parsed.stream && levelRow.schoolType === 'SECONDARY') {
          const [streamRow] = await executor
            .select({ id: streams.id })
            .from(streams)
            .where(eq(streams.code, parsed.stream));
          streamId = streamRow?.id ?? null;
        }

        const [inserted] = await executor
          .insert(classes)
          .values({
            adviserId: scope.adviserId,
            schoolYearId: scope.yearId,
            code,
            levelId: levelRow.id,
            streamId,
          })
          .returning();
        if (inserted) codeMap.set(inserted.code, inserted.id);
      }
    }

    return codeMap;
  }

  async findActiveClassByCode(
    executor: Executor = this.db,
    scope: OwnerScope,
    code: string,
  ): Promise<{ id: number } | null> {
    const [row] = await executor
      .select({ id: classes.id })
      .from(classes)
      .where(
        and(
          eq(classes.adviserId, scope.adviserId),
          eq(classes.schoolYearId, scope.yearId),
          eq(classes.code, code),
          isNull(classes.archivedAt),
        ),
      );
    return row ?? null;
  }

  async listRows(
    executor: Executor = this.db,
    scope: OwnerScope,
    filters?: {
      level?: string;
      q?: string;
      hasStudents?: boolean;
      hasRepeaters?: boolean;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
  ): Promise<ClassRow[]> {
    const conditions = [
      eq(classes.adviserId, scope.adviserId),
      eq(classes.schoolYearId, scope.yearId),
      isNull(classes.archivedAt),
    ];
    if (filters?.level) conditions.push(eq(levels.code, filters.level));

    const spec = alias(specialties, 'class_specialty');
    const pendingSpec = alias(specialties, 'class_pending_specialty');

    const classList = await executor
      .select({
        id: classes.id,
        code: classes.code,
        levelId: classes.levelId,
        levelCode: levels.code,
        levelNameAr: levels.nameAr,
        streamId: classes.streamId,
        streamCode: streams.code,
        streamNameAr: streams.nameAr,
        specialtyId: classes.specialtyId,
        specialtyNameAr: spec.nameAr,
        pendingSpecialtyId: classes.pendingSpecialtyId,
        pendingSpecialtyNameAr: pendingSpec.nameAr,
      })
      .from(classes)
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.streamId))
      .leftJoin(spec, eq(spec.id, classes.specialtyId))
      .leftJoin(pendingSpec, eq(pendingSpec.id, classes.pendingSpecialtyId))
      .where(and(...conditions))
      .orderBy(classes.code);

    if (classList.length === 0) return [];

    const classIds = classList.map((c) => c.id);
    const enrolledRows = await executor
      .select({
        classId: enrollments.classId,
        sex: students.sex,
        repeating: enrollments.repeating,
      })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          inArray(enrollments.classId, classIds),
          eq(enrollments.schoolYearId, scope.yearId),
          eq(students.status, 'ACTIVE'),
        ),
      );

    const statsByClass = new Map<
      number,
      { headcount: number; boys: number; girls: number; repeaters: number }
    >();
    for (const s of enrolledRows) {
      const entry = statsByClass.get(s.classId) ?? { headcount: 0, boys: 0, girls: 0, repeaters: 0 };
      entry.headcount++;
      if (s.sex === 'M') entry.boys++;
      if (s.sex === 'F') entry.girls++;
      if (s.repeating) entry.repeaters++;
      statsByClass.set(s.classId, entry);
    }

    let result: ClassRow[] = classList.map((c) => {
      const st = statsByClass.get(c.id) ?? { headcount: 0, boys: 0, girls: 0, repeaters: 0 };
      return {
        id: c.id,
        code: c.code,
        level: c.levelCode,
        stream: c.streamCode,
        levelId: c.levelId,
        levelNameAr: c.levelNameAr,
        streamId: c.streamId,
        streamNameAr: c.streamNameAr,
        ...toSpecialtyFields(c),
        ...st,
      };
    });

    if (filters?.hasStudents) result = result.filter((c) => c.headcount > 0);
    if (filters?.hasRepeaters) result = result.filter((c) => c.repeaters > 0);
    if (filters?.q?.trim()) {
      const q = filters.q.trim().toLowerCase();
      result = result.filter(
        (c) =>
          c.code.toLowerCase().includes(q) ||
          formatClassCodeAr(c.code).includes(filters.q!.trim()) ||
          (c.level && c.level.toLowerCase().includes(q)) ||
          (c.stream && c.stream.toLowerCase().includes(q)),
      );
    }

    const sortBy = filters?.sortBy || 'code';
    const sortOrder = filters?.sortOrder || 'asc';
    result.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'level') cmp = (a.level || '').localeCompare(b.level || '');
      else if (sortBy === 'headcount') cmp = a.headcount - b.headcount;
      else if (sortBy === 'boys') cmp = a.boys - b.boys;
      else if (sortBy === 'girls') cmp = a.girls - b.girls;
      else if (sortBy === 'repeaters') cmp = a.repeaters - b.repeaters;
      else cmp = a.code.localeCompare(b.code);
      return sortOrder === 'desc' ? -cmp : cmp;
    });

    return result;
  }

  async findDetailById(
    executor: Executor = this.db,
    scope: OwnerScope,
    id: number,
  ): Promise<ClassDetail | null> {
    const spec = alias(specialties, 'class_specialty');
    const pendingSpec = alias(specialties, 'class_pending_specialty');

    const [cls] = await executor
      .select({
        id: classes.id,
        code: classes.code,
        headTeacherProfessorId: classes.headTeacherProfessorId,
        presidentStudentId: classes.presidentStudentId,
        breakSlots: classes.breakSlots,
        levelId: classes.levelId,
        levelCode: levels.code,
        levelNameAr: levels.nameAr,
        streamId: classes.streamId,
        streamCode: streams.code,
        streamNameAr: streams.nameAr,
        specialtyId: classes.specialtyId,
        specialtyNameAr: spec.nameAr,
        pendingSpecialtyId: classes.pendingSpecialtyId,
        pendingSpecialtyNameAr: pendingSpec.nameAr,
      })
      .from(classes)
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.streamId))
      .leftJoin(spec, eq(spec.id, classes.specialtyId))
      .leftJoin(pendingSpec, eq(pendingSpec.id, classes.pendingSpecialtyId))
      .where(and(eq(classes.id, id), eq(classes.adviserId, scope.adviserId)));

    if (!cls) return null;

    const [enrolledStudents, headTeacher, presidentStudent, assignedProfessors] = await Promise.all([
      executor
        .select({ sex: students.sex, repeating: enrollments.repeating })
        .from(enrollments)
        .innerJoin(students, eq(students.id, enrollments.studentId))
        .where(
          and(
            eq(enrollments.classId, cls.id),
            eq(enrollments.schoolYearId, scope.yearId),
            eq(students.status, 'ACTIVE'),
          ),
        ),
      cls.headTeacherProfessorId
        ? executor
            .select({ id: professors.id, fullName: professors.fullName })
            .from(professors)
            .where(
              and(
                eq(professors.id, cls.headTeacherProfessorId),
                eq(professors.adviserId, scope.adviserId),
              ),
            )
            .then(([ht]) => ht ?? null)
        : Promise.resolve(null),
      cls.presidentStudentId
        ? executor
            .select({ id: students.id, fullName: students.fullName })
            .from(students)
            .innerJoin(enrollments, eq(enrollments.studentId, students.id))
            .where(
              and(
                eq(students.id, cls.presidentStudentId),
                eq(students.adviserId, scope.adviserId),
                eq(enrollments.classId, cls.id),
                eq(enrollments.schoolYearId, scope.yearId),
                eq(students.status, 'ACTIVE'),
              ),
            )
            .then(([ps]) => ps ?? null)
        : Promise.resolve(null),
      executor
        .select({
          id: professors.id,
          fullName: professors.fullName,
          subjectCode: professorAssignments.subjectCode,
        })
        .from(professorAssignments)
        .innerJoin(professors, eq(professors.id, professorAssignments.professorId))
        .where(
          and(
            eq(professorAssignments.classId, cls.id),
            eq(professorAssignments.schoolYearId, scope.yearId),
            eq(professors.adviserId, scope.adviserId),
          ),
        ),
    ]);

    return {
      id: cls.id,
      code: cls.code,
      level: cls.levelCode,
      stream: cls.streamCode,
      levelId: cls.levelId,
      levelNameAr: cls.levelNameAr,
      streamId: cls.streamId,
      streamNameAr: cls.streamNameAr,
      ...toSpecialtyFields(cls),
      headcount: enrolledStudents.length,
      boys: enrolledStudents.filter((s) => s.sex === 'M').length,
      girls: enrolledStudents.filter((s) => s.sex === 'F').length,
      repeaters: enrolledStudents.filter((s) => s.repeating).length,
      breakSlots: (cls.breakSlots as SchoolSlot[]) || [],
      headTeacher,
      presidentStudent,
      professors: assignedProfessors,
    };
  }

  async existsInSelectedYear(
    executor: Executor = this.db,
    scope: OwnerScope,
    id: number,
  ): Promise<boolean> {
    const [row] = await executor
      .select({ id: classes.id })
      .from(classes)
      .where(
        and(
          eq(classes.id, id),
          eq(classes.adviserId, scope.adviserId),
          eq(classes.schoolYearId, scope.yearId),
        ),
      );
    return Boolean(row);
  }

  async findActiveUnarchivedInYear(
    executor: Executor,
    scope: OwnerScope,
    id: number,
  ): Promise<{ id: number } | null> {
    const [row] = await executor
      .select({ id: classes.id })
      .from(classes)
      .where(
        and(
          eq(classes.id, id),
          eq(classes.adviserId, scope.adviserId),
          eq(classes.schoolYearId, scope.yearId),
          isNull(classes.archivedAt),
        ),
      );
    return row ?? null;
  }

  async isActiveStudentInClass(
    executor: Executor,
    scope: OwnerScope,
    classId: number,
    studentId: number,
  ): Promise<boolean> {
    const [row] = await executor
      .select({ id: students.id })
      .from(students)
      .innerJoin(enrollments, eq(enrollments.studentId, students.id))
      .where(
        and(
          eq(students.id, studentId),
          eq(students.adviserId, scope.adviserId),
          eq(students.status, 'ACTIVE'),
          eq(enrollments.classId, classId),
          eq(enrollments.schoolYearId, scope.yearId),
        ),
      )
      .limit(1);
    return Boolean(row);
  }

  async updateOwnedClass(
    executor: Executor,
    scope: OwnerScope,
    id: number,
    values: Partial<typeof classes.$inferInsert>,
  ): Promise<void> {
    await executor
      .update(classes)
      .set(values)
      .where(and(eq(classes.id, id), eq(classes.adviserId, scope.adviserId)));
  }

  async hasActiveEnrolledStudents(
    executor: Executor,
    scope: OwnerScope,
    classId: number,
  ): Promise<boolean> {
    const [row] = await executor
      .select({ enrollmentId: enrollments.id })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          eq(enrollments.classId, classId),
          eq(enrollments.schoolYearId, scope.yearId),
          eq(students.status, 'ACTIVE'),
        ),
      )
      .limit(1);
    return Boolean(row);
  }

  async moveEnrollments(
    executor: Executor,
    schoolYearId: number,
    fromClassId: number,
    toClassId: number,
  ): Promise<void> {
    await executor
      .update(enrollments)
      .set({ classId: toClassId })
      .where(and(eq(enrollments.classId, fromClassId), eq(enrollments.schoolYearId, schoolYearId)));
  }
}
