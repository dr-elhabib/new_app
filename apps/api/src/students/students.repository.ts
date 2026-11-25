import { Inject, Injectable } from '@nestjs/common';
import {
  normalizeName,
  type StudentDetail,
  type StudentSearchResult,
  type StudentStatus,
} from '@oriachad/shared';
import { and, desc, asc, eq, ilike, or, sql } from 'drizzle-orm';
import type { OwnerScope } from '../access/scope';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { classes, enrollments, schoolYears, students } from '../db/schema/index';

export type StudentRow = typeof students.$inferSelect;

@Injectable()
export class StudentsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async list(
    executor: Executor = this.db,
    scope: OwnerScope,
    query: {
      classId?: number;
      q?: string;
      status?: string;
      page?: number;
      limit?: number;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
  ) {
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.max(1, Math.min(100, Number(query.limit || 50)));
    const offset = (page - 1) * limit;

    const conditions = [eq(students.adviserId, scope.adviserId)];
    if (query.status && query.status !== 'ALL') {
      conditions.push(eq(students.status, query.status as StudentStatus));
    }
    if (query.classId) {
      conditions.push(eq(enrollments.classId, Number(query.classId)));
    }
    if (query.q?.trim()) {
      const q = query.q.trim();
      const normQ = normalizeName(q);
      const qConditions = [
        ilike(students.fullName, `%${q}%`),
        ilike(students.normalizedName, `%${normQ}%`),
        ilike(classes.code, `%${q}%`),
      ];
      if (!isNaN(Number(q))) qConditions.push(eq(students.id, Number(q)));
      conditions.push(or(...qConditions)!);
    }

    const orderDirection = query.sortOrder === 'desc' ? desc : asc;
    let orderClause = orderDirection(students.fullName);
    if (query.sortBy === 'birthDate') orderClause = orderDirection(students.birthDate);
    else if (query.sortBy === 'classCode') orderClause = orderDirection(classes.code);
    else if (query.sortBy === 'status') orderClause = orderDirection(students.status);
    else if (query.sortBy === 'sex') orderClause = orderDirection(students.sex);

    const [rows, [countRow], [statsRow]] = await Promise.all([
      executor
        .select({
          id: students.id,
          firstName: students.firstName,
          lastName: students.lastName,
          fullName: students.fullName,
          birthDate: students.birthDate,
          sex: students.sex,
          status: students.status,
          classId: enrollments.classId,
          classCode: classes.code,
          repeating: enrollments.repeating,
          schoolingSystem: enrollments.schoolingSystem,
          isClassLeader: enrollments.isClassLeader,
        })
        .from(students)
        .innerJoin(
          enrollments,
          and(eq(enrollments.studentId, students.id), eq(enrollments.schoolYearId, scope.yearId)),
        )
        .innerJoin(classes, eq(classes.id, enrollments.classId))
        .where(and(...conditions))
        .orderBy(orderClause)
        .limit(limit)
        .offset(offset),
      executor
        .select({ count: sql<number>`count(*)` })
        .from(students)
        .innerJoin(
          enrollments,
          and(eq(enrollments.studentId, students.id), eq(enrollments.schoolYearId, scope.yearId)),
        )
        .innerJoin(classes, eq(classes.id, enrollments.classId))
        .where(and(...conditions)),
      executor
        .select({
          total: sql<number>`count(*)`,
          active: sql<number>`count(*) filter (where ${students.status} = 'ACTIVE')`,
          repeating: sql<number>`count(*) filter (where ${enrollments.repeating} = true)`,
          nonActive: sql<number>`count(*) filter (where ${students.status} <> 'ACTIVE')`,
        })
        .from(students)
        .innerJoin(
          enrollments,
          and(eq(enrollments.studentId, students.id), eq(enrollments.schoolYearId, scope.yearId)),
        )
        .where(eq(students.adviserId, scope.adviserId)),
    ]);

    return {
      items: rows.map((r) => ({
        id: r.id,
        firstName: r.firstName,
        lastName: r.lastName,
        fullName: r.fullName,
        birthDate: r.birthDate,
        sex: r.sex,
        classId: r.classId,
        classCode: r.classCode,
        repeating: r.repeating ?? false,
        status: r.status,
        schoolingSystem: r.schoolingSystem,
        isClassLeader: r.isClassLeader,
      })),
      total: Number(countRow?.count ?? 0),
      stats: {
        total: Number(statsRow?.total ?? 0),
        active: Number(statsRow?.active ?? 0),
        repeating: Number(statsRow?.repeating ?? 0),
        nonActive: Number(statsRow?.nonActive ?? 0),
      },
    };
  }

  async search(
    executor: Executor = this.db,
    scope: OwnerScope,
    term: string,
  ): Promise<StudentSearchResult[]> {
    const whereConditions = [eq(students.adviserId, scope.adviserId)];
    if (term.length >= 2) {
      const normalized = normalizeName(term);
      const qConditions = [
        ilike(students.normalizedName, `%${normalized}%`),
        ilike(students.fullName, `%${term}%`),
        ilike(classes.code, `%${term}%`),
      ];
      if (!isNaN(Number(term))) qConditions.push(eq(students.id, Number(term)));
      whereConditions.push(or(...qConditions)!);
    }

    return executor
      .select({
        id: students.id,
        fullName: students.fullName,
        classId: enrollments.classId,
        classCode: classes.code,
        status: students.status,
      })
      .from(students)
      .leftJoin(
        enrollments,
        and(eq(enrollments.studentId, students.id), eq(enrollments.schoolYearId, scope.yearId)),
      )
      .leftJoin(classes, eq(classes.id, enrollments.classId))
      .where(and(...whereConditions))
      .orderBy(students.fullName)
      .limit(20);
  }

  async ownedClassExists(
    executor: Executor,
    scope: OwnerScope,
    classId: number,
  ): Promise<boolean> {
    const [cls] = await executor
      .select({ id: classes.id })
      .from(classes)
      .where(
        and(
          eq(classes.id, classId),
          eq(classes.adviserId, scope.adviserId),
          eq(classes.schoolYearId, scope.yearId),
        ),
      );
    return Boolean(cls);
  }

  async findByIdentity(
    executor: Executor,
    adviserId: number,
    normalizedName: string,
    birthDate: string,
  ): Promise<StudentRow | null> {
    const [row] = await executor
      .select()
      .from(students)
      .where(
        and(
          eq(students.adviserId, adviserId),
          eq(students.normalizedName, normalizedName),
          eq(students.birthDate, birthDate),
        ),
      );
    return row ?? null;
  }

  async findEnrollmentId(
    executor: Executor,
    studentId: number,
    schoolYearId: number,
  ): Promise<number | null> {
    const [row] = await executor
      .select({ id: enrollments.id })
      .from(enrollments)
      .where(and(eq(enrollments.studentId, studentId), eq(enrollments.schoolYearId, schoolYearId)));
    return row?.id ?? null;
  }

  async hasEnrolledStudents(executor: Executor = this.db, scope: OwnerScope): Promise<boolean> {
    const [row] = await executor
      .select({ id: students.id })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          eq(students.adviserId, scope.adviserId),
          eq(enrollments.schoolYearId, scope.yearId),
          eq(students.status, 'ACTIVE'),
        ),
      )
      .limit(1);
    return Boolean(row);
  }

  async insertStudent(executor: Executor, values: typeof students.$inferInsert): Promise<StudentRow> {
    const [inserted] = await executor.insert(students).values(values).returning();
    return inserted!;
  }

  async updateOwnedStudent(
    executor: Executor,
    scope: OwnerScope,
    id: number,
    values: Partial<typeof students.$inferInsert>,
  ): Promise<void> {
    await executor
      .update(students)
      .set(values)
      .where(and(eq(students.id, id), eq(students.adviserId, scope.adviserId)));
  }

  async insertEnrollment(executor: Executor, values: typeof enrollments.$inferInsert): Promise<void> {
    await executor.insert(enrollments).values(values);
  }

  async updateEnrollmentForYear(
    executor: Executor,
    studentId: number,
    schoolYearId: number,
    values: Partial<typeof enrollments.$inferInsert>,
  ): Promise<void> {
    await executor
      .update(enrollments)
      .set(values)
      .where(and(eq(enrollments.studentId, studentId), eq(enrollments.schoolYearId, schoolYearId)));
  }

  async updateEnrollmentById(
    executor: Executor,
    enrollmentId: number,
    values: Partial<typeof enrollments.$inferInsert>,
  ): Promise<void> {
    await executor.update(enrollments).set(values).where(eq(enrollments.id, enrollmentId));
  }

  async findDetailById(
    executor: Executor = this.db,
    scope: OwnerScope,
    id: number,
  ): Promise<StudentDetail | null> {
    const [student] = await executor
      .select()
      .from(students)
      .where(and(eq(students.id, id), eq(students.adviserId, scope.adviserId)));

    if (!student) return null;

    const [[currentEnr], history] = await Promise.all([
      executor
        .select({
          classId: enrollments.classId,
          classCode: classes.code,
          repeating: enrollments.repeating,
          schoolingSystem: enrollments.schoolingSystem,
          isClassLeader: enrollments.isClassLeader,
          enrolledOn: enrollments.enrolledOn,
          repeatCount: enrollments.repeatCount,
        })
        .from(enrollments)
        .innerJoin(classes, eq(classes.id, enrollments.classId))
        .where(and(eq(enrollments.studentId, id), eq(enrollments.schoolYearId, scope.yearId))),
      executor
        .select({
          id: enrollments.id,
          schoolYearId: enrollments.schoolYearId,
          yearName: schoolYears.label,
          classId: enrollments.classId,
          classCode: classes.code,
          repeating: enrollments.repeating,
          schoolingSystem: enrollments.schoolingSystem,
          isClassLeader: enrollments.isClassLeader,
          enrolledOn: enrollments.enrolledOn,
          repeatCount: enrollments.repeatCount,
        })
        .from(enrollments)
        .innerJoin(schoolYears, eq(schoolYears.id, enrollments.schoolYearId))
        .innerJoin(classes, eq(classes.id, enrollments.classId))
        .where(eq(enrollments.studentId, id))
        .orderBy(desc(schoolYears.order)),
    ]);

    return {
      id: student.id,
      firstName: student.firstName,
      lastName: student.lastName,
      fullName: student.fullName,
      birthDate: student.birthDate,
      sex: student.sex,
      classId: currentEnr?.classId ?? null,
      classCode: currentEnr?.classCode ?? null,
      repeating: currentEnr?.repeating ?? false,
      status: student.status,
      placeOfBirth: student.placeOfBirth,
      isFatherOrphan: student.isFatherOrphan,
      isMotherOrphan: student.isMotherOrphan,
      isNeedy: student.isNeedy,
      fatherProfession: student.fatherProfession,
      motherProfession: student.motherProfession,
      tutorName: student.tutorName,
      tutorPhone: student.tutorPhone,
      tutorEmail: student.tutorEmail,
      hasChronicDisease: student.hasChronicDisease,
      specialNeeds: student.specialNeeds,
      healthNotes: student.healthNotes,
      isOrphan: student.isOrphan,
      leftOn: student.leftOn,
      schoolingSystem: currentEnr?.schoolingSystem ?? null,
      isClassLeader: currentEnr?.isClassLeader ?? undefined,
      enrolledOn: currentEnr?.enrolledOn ?? null,
      repeatCount: currentEnr?.repeatCount ?? null,
      enrollments: history,
    };
  }
}
