import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  ErrorCode,
  normalizeName,
  type CreateStudentInput,
  type RemoveStudentInput,
  type StudentDetail,
  type StudentSearchResult,
  type StudentStatus,
  type UpdateStudentInput,
} from '@oriachad/shared';
import { and, asc, desc, eq, ilike, or, sql } from 'drizzle-orm';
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
      if (!isNaN(Number(q))) {
        qConditions.push(eq(students.id, Number(q)));
      }
      conditions.push(or(...qConditions)!);
    }

    const orderDirection = query.sortOrder === 'desc' ? desc : asc;
    let orderClause = orderDirection(students.fullName);
    if (query.sortBy === 'birthDate') {
      orderClause = orderDirection(students.birthDate);
    } else if (query.sortBy === 'classCode') {
      orderClause = orderDirection(classes.code);
    } else if (query.sortBy === 'status') {
      orderClause = orderDirection(students.status);
    } else if (query.sortBy === 'sex') {
      orderClause = orderDirection(students.sex);
    }

    const rows = await this.db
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
        and(
          eq(enrollments.studentId, students.id),
          eq(enrollments.schoolYearId, scope.yearId),
        ),
      )
      .innerJoin(classes, eq(classes.id, enrollments.classId))
      .where(and(...conditions))
      .orderBy(orderClause)
      .limit(limit)
      .offset(offset);

    const [countRow] = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(students)
      .innerJoin(
        enrollments,
        and(
          eq(enrollments.studentId, students.id),
          eq(enrollments.schoolYearId, scope.yearId),
        ),
      )
      .innerJoin(classes, eq(classes.id, enrollments.classId))
      .where(and(...conditions));

    const [statsRow] = await this.db
      .select({
        total: sql<number>`count(*)`,
        active: sql<number>`count(*) filter (where ${students.status} = 'ACTIVE')`,
        repeating: sql<number>`count(*) filter (where ${enrollments.repeating} = true)`,
        nonActive: sql<number>`count(*) filter (where ${students.status} <> 'ACTIVE')`,
      })
      .from(students)
      .innerJoin(
        enrollments,
        and(
          eq(enrollments.studentId, students.id),
          eq(enrollments.schoolYearId, scope.yearId),
        ),
      )
      .where(eq(students.adviserId, scope.adviserId));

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

  /** Quick search for autocomplete and dropdown selectors. */
  async search(scope: OwnerScope, q: string): Promise<StudentSearchResult[]> {
    const term = q.trim();
    if (term.length === 1) {
      return [];
    }
    const whereConditions = [eq(students.adviserId, scope.adviserId)];

    if (term.length >= 2) {
      const normalized = normalizeName(term);
      const qConditions = [
        ilike(students.normalizedName, `%${normalized}%`),
        ilike(students.fullName, `%${term}%`),
        ilike(classes.code, `%${term}%`),
      ];
      if (!isNaN(Number(term))) {
        qConditions.push(eq(students.id, Number(term)));
      }
      whereConditions.push(or(...qConditions)!);
    }

    const rows = await this.db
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
        and(
          eq(enrollments.studentId, students.id),
          eq(enrollments.schoolYearId, scope.yearId),
        ),
      )
      .leftJoin(classes, eq(classes.id, enrollments.classId))
      .where(and(...whereConditions))
      .orderBy(students.fullName)
      .limit(20);
    return rows;
  }

  async create(scope: OwnerScope, input: CreateStudentInput): Promise<StudentDetail> {
    const normalized = normalizeName(input.fullName);
    const birthDate = input.birthDate;

    // Check if class exists and belongs to adviser & active year
    const [cls] = await this.db
      .select({ id: classes.id })
      .from(classes)
      .where(
        and(
          eq(classes.id, input.classId),
          eq(classes.adviserId, scope.adviserId),
          eq(classes.schoolYearId, scope.yearId),
        ),
      );
    if (!cls) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    // Check if student with same normalized name and birth date already exists under adviser
    const [existingStudent] = await this.db
      .select()
      .from(students)
      .where(
        and(
          eq(students.adviserId, scope.adviserId),
          eq(students.normalizedName, normalized),
          eq(students.birthDate, birthDate),
        ),
      );

    let studentId: number;

    if (existingStudent) {
      // Check if already enrolled in the current active school year
      const [currentEnr] = await this.db
        .select({ id: enrollments.id })
        .from(enrollments)
        .where(
          and(
            eq(enrollments.studentId, existingStudent.id),
            eq(enrollments.schoolYearId, scope.yearId),
          ),
        );

      if (currentEnr) {
        throw new AppError(ErrorCode.CONFLICT);
      }

      studentId = existingStudent.id;
      const isFatherOrphan = input.isFatherOrphan ?? existingStudent.isFatherOrphan;
      const isMotherOrphan = input.isMotherOrphan ?? existingStudent.isMotherOrphan;
      const isOrphan = isFatherOrphan || isMotherOrphan;

      await this.db
        .update(students)
        .set({
          status: 'ACTIVE',
          leftOn: null,
          firstName: input.firstName ?? existingStudent.firstName,
          lastName: input.lastName ?? existingStudent.lastName,
          fullName: input.fullName,
          sex: input.sex,
          placeOfBirth: input.placeOfBirth ?? existingStudent.placeOfBirth,
          isFatherOrphan,
          isMotherOrphan,
          isOrphan,
          isNeedy: input.isNeedy ?? existingStudent.isNeedy,
          fatherProfession: input.fatherProfession ?? existingStudent.fatherProfession,
          motherProfession: input.motherProfession ?? existingStudent.motherProfession,
          tutorName: input.tutorName ?? existingStudent.tutorName,
          tutorPhone: input.tutorPhone ?? existingStudent.tutorPhone,
          tutorEmail: input.tutorEmail ?? existingStudent.tutorEmail,
          hasChronicDisease: input.hasChronicDisease ?? existingStudent.hasChronicDisease,
          healthNotes: input.healthNotes ?? existingStudent.healthNotes,
          specialNeeds: input.specialNeeds ?? existingStudent.specialNeeds,
        })
        .where(eq(students.id, studentId));
    } else {
      const isFatherOrphan = input.isFatherOrphan ?? false;
      const isMotherOrphan = input.isMotherOrphan ?? false;
      const isOrphan = isFatherOrphan || isMotherOrphan;

      const [inserted] = await this.db
        .insert(students)
        .values({
          adviserId: scope.adviserId,
          firstName: input.firstName ?? null,
          lastName: input.lastName ?? null,
          fullName: input.fullName,
          normalizedName: normalized,
          birthDate,
          sex: input.sex,
          placeOfBirth: input.placeOfBirth ?? null,
          isFatherOrphan,
          isMotherOrphan,
          isOrphan,
          isNeedy: input.isNeedy ?? false,
          fatherProfession: input.fatherProfession ?? null,
          motherProfession: input.motherProfession ?? null,
          tutorName: input.tutorName ?? null,
          tutorPhone: input.tutorPhone ?? null,
          tutorEmail: input.tutorEmail || null,
          hasChronicDisease: input.hasChronicDisease ?? false,
          healthNotes: input.healthNotes ?? null,
          specialNeeds: input.specialNeeds ?? null,
          status: 'ACTIVE',
        })
        .returning();
      studentId = inserted!.id;
    }

    // Insert enrollment
    await this.db.insert(enrollments).values({
      studentId,
      schoolYearId: scope.yearId,
      classId: input.classId,
      repeating: input.repeating ?? false,
      schoolingSystem: input.schoolingSystem ?? 'EXTERNAL',
      isClassLeader: input.isClassLeader ?? false,
      enrolledOn: input.enrolledOn ?? null,
      repeatCount: input.repeatCount ?? 0,
    });

    return this.get(scope, studentId);
  }

  async get(scope: OwnerScope, id: number): Promise<StudentDetail> {
    const [student] = await this.db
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
        schoolingSystem: enrollments.schoolingSystem,
        isClassLeader: enrollments.isClassLeader,
        enrolledOn: enrollments.enrolledOn,
        repeatCount: enrollments.repeatCount,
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
        schoolingSystem: enrollments.schoolingSystem,
        isClassLeader: enrollments.isClassLeader,
        enrolledOn: enrollments.enrolledOn,
        repeatCount: enrollments.repeatCount,
      })
      .from(enrollments)
      .innerJoin(schoolYears, eq(schoolYears.id, enrollments.schoolYearId))
      .innerJoin(classes, eq(classes.id, enrollments.classId))
      .where(eq(enrollments.studentId, id))
      .orderBy(desc(schoolYears.order));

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

  async update(scope: OwnerScope, id: number, input: UpdateStudentInput) {
    const existing = await this.get(scope, id);
    const updates: Record<string, unknown> = {};
    if (input.firstName !== undefined) updates.firstName = input.firstName;
    if (input.lastName !== undefined) updates.lastName = input.lastName;
    if (input.fullName !== undefined) {
      updates.fullName = input.fullName;
      updates.normalizedName = normalizeName(input.fullName);
    } else if (input.firstName !== undefined || input.lastName !== undefined) {
      const fn = input.firstName !== undefined ? input.firstName : existing.firstName;
      const ln = input.lastName !== undefined ? input.lastName : existing.lastName;
      const computed = [ln, fn].filter(Boolean).join(' ');
      if (computed) {
        updates.fullName = computed;
        updates.normalizedName = normalizeName(computed);
      }
    }
    if (input.birthDate !== undefined) updates.birthDate = input.birthDate;
    if (input.sex !== undefined) updates.sex = input.sex;
    if (input.placeOfBirth !== undefined) updates.placeOfBirth = input.placeOfBirth;
    if (input.isFatherOrphan !== undefined) updates.isFatherOrphan = input.isFatherOrphan;
    if (input.isMotherOrphan !== undefined) updates.isMotherOrphan = input.isMotherOrphan;
    if (input.isNeedy !== undefined) updates.isNeedy = input.isNeedy;
    if (input.fatherProfession !== undefined) updates.fatherProfession = input.fatherProfession;
    if (input.motherProfession !== undefined) updates.motherProfession = input.motherProfession;
    if (input.tutorName !== undefined) updates.tutorName = input.tutorName;
    if (input.tutorPhone !== undefined) updates.tutorPhone = input.tutorPhone;
    if (input.tutorEmail !== undefined) updates.tutorEmail = input.tutorEmail;
    if (input.hasChronicDisease !== undefined) updates.hasChronicDisease = input.hasChronicDisease;
    if (input.specialNeeds !== undefined) updates.specialNeeds = input.specialNeeds;
    if (input.healthNotes !== undefined) updates.healthNotes = input.healthNotes;

    // Sync isOrphan
    const fatherOrphan = input.isFatherOrphan !== undefined ? input.isFatherOrphan : existing.isFatherOrphan;
    const motherOrphan = input.isMotherOrphan !== undefined ? input.isMotherOrphan : existing.isMotherOrphan;
    if (input.isFatherOrphan !== undefined || input.isMotherOrphan !== undefined) {
      updates.isOrphan = Boolean(fatherOrphan || motherOrphan);
    } else if (input.isOrphan !== undefined) {
      updates.isOrphan = input.isOrphan;
      if (!input.isOrphan) {
        updates.isFatherOrphan = false;
        updates.isMotherOrphan = false;
      }
    }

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

    // Update active year enrollment fields if passed
    const enrUpdates: Record<string, unknown> = {};
    if (input.schoolingSystem !== undefined) enrUpdates.schoolingSystem = input.schoolingSystem;
    if (input.isClassLeader !== undefined) enrUpdates.isClassLeader = input.isClassLeader;
    if (input.enrolledOn !== undefined) enrUpdates.enrolledOn = input.enrolledOn;
    if (input.repeatCount !== undefined) enrUpdates.repeatCount = input.repeatCount;
    if (input.repeating !== undefined) enrUpdates.repeating = input.repeating;

    if (Object.keys(enrUpdates).length > 0) {
      await this.db
        .update(enrollments)
        .set(enrUpdates)
        .where(
          and(
            eq(enrollments.studentId, id),
            eq(enrollments.schoolYearId, scope.yearId),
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
