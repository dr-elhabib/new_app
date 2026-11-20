import { Inject, Injectable } from '@nestjs/common';
import {
  type ArchiveClassInput,
  type ClassDetail,
  type ClassRow,
  type CreateClassInput,
  ErrorCode,
  formatClassCodeAr,
  parseClassCode,
  type PatchClassInput,
  type SchoolSlot,
} from '@oriachad/shared';
import { AppError } from '@oriachad/shared';
import { and, eq, isNull } from 'drizzle-orm';
import type { OwnerScope } from '../access/scope';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import {
  classes,
  enrollments,
  professorAssignments,
  levels,
  professors,
  streams,
  students,
} from '../db/schema/index';

@Injectable()
export class ClassesService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async ensureClasses(
    tx: Database,
    scope: OwnerScope,
    codes: string[],
  ): Promise<Map<string, number>> {
    const codeMap = new Map<string, number>();
    if (codes.length === 0) return codeMap;

    const existing = await tx
      .select({ id: classes.id, code: classes.code })
      .from(classes)
      .where(
        and(
          eq(classes.adviserId, scope.adviserId),
          eq(classes.schoolYearId, scope.yearId),
        ),
      );

    for (const c of existing) {
      codeMap.set(c.code, c.id);
    }

    for (const code of codes) {
      if (!codeMap.has(code)) {
        const parsed = parseClassCode(code);
        if (!parsed) throw new AppError(ErrorCode.VALIDATION);

        const [levelRow] = await tx
          .select({ id: levels.id, schoolType: levels.schoolType })
          .from(levels)
          .where(eq(levels.code, parsed.level));
        if (!levelRow) throw new AppError(ErrorCode.VALIDATION);

        let specialtyId: number | null = null;
        if (parsed.stream && levelRow.schoolType === 'SECONDARY') {
          const [streamRow] = await tx
            .select({ id: streams.id })
            .from(streams)
            .where(eq(streams.code, parsed.stream));
          specialtyId = streamRow?.id ?? null;
        }

        const [inserted] = await tx
          .insert(classes)
          .values({
            adviserId: scope.adviserId,
            schoolYearId: scope.yearId,
            code,
            levelId: levelRow.id,
            specialtyId,
          })
          .returning();
        if (inserted) {
          codeMap.set(inserted.code, inserted.id);
        }
      }
    }

    return codeMap;
  }

  async create(scope: OwnerScope, input: CreateClassInput): Promise<ClassRow> {
    const rawCode = input.code.trim();
    const parsed = parseClassCode(rawCode);
    if (!parsed) {
      throw new AppError(ErrorCode.VALIDATION, { field: 'code', message: 'رمز القسم غير صالح' });
    }

    const [existing] = await this.db
      .select({ id: classes.id })
      .from(classes)
      .where(
        and(
          eq(classes.adviserId, scope.adviserId),
          eq(classes.schoolYearId, scope.yearId),
          eq(classes.code, parsed.code),
          isNull(classes.archivedAt),
        ),
      );

    if (existing) {
      throw new AppError(ErrorCode.CONFLICT, { field: 'code', message: 'هذا القسم مسجل بالفعل' });
    }

    const map = await this.ensureClasses(this.db, scope, [parsed.code]);
    const id = map.get(parsed.code);
    if (!id) {
      throw new AppError(ErrorCode.UNKNOWN, { message: 'فشل إنشاء القسم' });
    }

    const rows = await this.list(scope, { q: parsed.code });
    const created = rows.find((r) => r.id === id);
    if (!created) {
      throw new AppError(ErrorCode.UNKNOWN, { message: 'فشل استرجاع بيانات القسم بعد إنشائه' });
    }
    return created;
  }

  async list(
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
    if (filters?.level) {
      conditions.push(eq(levels.code, filters.level));
    }

    const classList = await this.db
      .select({
        id: classes.id,
        code: classes.code,
        levelId: classes.levelId,
        levelCode: levels.code,
        levelNameAr: levels.nameAr,
        specialtyId: classes.specialtyId,
        specialtyCode: streams.code,
        specialtyNameAr: streams.nameAr,
      })
      .from(classes)
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.specialtyId))
      .where(and(...conditions))
      .orderBy(classes.code);

    let result: ClassRow[] = [];

    for (const c of classList) {
      const enrolledStudents = await this.db
        .select({
          sex: students.sex,
          repeating: enrollments.repeating,
        })
        .from(enrollments)
        .innerJoin(students, eq(students.id, enrollments.studentId))
        .where(
          and(
            eq(enrollments.classId, c.id),
            eq(enrollments.schoolYearId, scope.yearId),
            eq(students.status, 'ACTIVE'),
          ),
        );

      const headcount = enrolledStudents.length;
      const boys = enrolledStudents.filter((s) => s.sex === 'M').length;
      const girls = enrolledStudents.filter((s) => s.sex === 'F').length;
      const repeaters = enrolledStudents.filter((s) => s.repeating).length;

      result.push({
        id: c.id,
        code: c.code,
        level: c.levelCode,
        stream: c.specialtyCode,
        levelId: c.levelId,
        levelNameAr: c.levelNameAr,
        specialtyId: c.specialtyId,
        specialtyNameAr: c.specialtyNameAr,
        headcount,
        boys,
        girls,
        repeaters,
      });
    }

    if (filters?.hasStudents) {
      result = result.filter((c) => c.headcount > 0);
    }
    if (filters?.hasRepeaters) {
      result = result.filter((c) => c.repeaters > 0);
    }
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
      if (sortBy === 'level') {
        cmp = (a.level || '').localeCompare(b.level || '');
      } else if (sortBy === 'headcount') {
        cmp = a.headcount - b.headcount;
      } else if (sortBy === 'boys') {
        cmp = a.boys - b.boys;
      } else if (sortBy === 'girls') {
        cmp = a.girls - b.girls;
      } else if (sortBy === 'repeaters') {
        cmp = a.repeaters - b.repeaters;
      } else {
        cmp = a.code.localeCompare(b.code);
      }
      return sortOrder === 'desc' ? -cmp : cmp;
    });

    return result;
  }

  async get(scope: OwnerScope, id: number): Promise<ClassDetail> {
    const [cls] = await this.db
      .select({
        id: classes.id,
        code: classes.code,
        headTeacherProfessorId: classes.headTeacherProfessorId,
        breakSlots: classes.breakSlots,
        levelId: classes.levelId,
        levelCode: levels.code,
        levelNameAr: levels.nameAr,
        specialtyId: classes.specialtyId,
        specialtyCode: streams.code,
        specialtyNameAr: streams.nameAr,
      })
      .from(classes)
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.specialtyId))
      .where(
        and(
          eq(classes.id, id),
          eq(classes.adviserId, scope.adviserId),
        ),
      );

    if (!cls) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }

    const enrolledStudents = await this.db
      .select({
        sex: students.sex,
        repeating: enrollments.repeating,
      })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          eq(enrollments.classId, cls.id),
          eq(enrollments.schoolYearId, scope.yearId),
          eq(students.status, 'ACTIVE'),
        ),
      );

    const headcount = enrolledStudents.length;
    const boys = enrolledStudents.filter((s) => s.sex === 'M').length;
    const girls = enrolledStudents.filter((s) => s.sex === 'F').length;
    const repeaters = enrolledStudents.filter((s) => s.repeating).length;

    let headTeacher: { id: number; fullName: string } | null = null;
    if (cls.headTeacherProfessorId) {
      const [ht] = await this.db
        .select({ id: professors.id, fullName: professors.fullName })
        .from(professors)
        .where(
          and(
            eq(professors.id, cls.headTeacherProfessorId),
            eq(professors.adviserId, scope.adviserId),
          ),
        );
      if (ht) {
        headTeacher = ht;
      }
    }

    const assignedProfessors = await this.db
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
      );

    return {
      id: cls.id,
      code: cls.code,
      level: cls.levelCode,
      stream: cls.specialtyCode,
      levelId: cls.levelId,
      levelNameAr: cls.levelNameAr,
      specialtyId: cls.specialtyId,
      specialtyNameAr: cls.specialtyNameAr,
      headcount,
      boys,
      girls,
      repeaters,
      breakSlots: (cls.breakSlots as SchoolSlot[]) || [],
      headTeacher,
      professors: assignedProfessors,
    };
  }

  /** Reading a class of any year is fine; changing one needs it to belong to the selected (current) year. */
  private async assertInSelectedYear(scope: OwnerScope, id: number): Promise<void> {
    const [row] = await this.db
      .select({ id: classes.id })
      .from(classes)
      .where(and(eq(classes.id, id), eq(classes.adviserId, scope.adviserId), eq(classes.schoolYearId, scope.yearId)));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND);
  }

  async update(scope: OwnerScope, id: number, input: PatchClassInput): Promise<ClassDetail> {
    await this.assertInSelectedYear(scope, id);

    const updates: Record<string, unknown> = {};
    if (input.headTeacherProfessorId !== undefined) {
      updates.headTeacherProfessorId = input.headTeacherProfessorId;
    }
    if (input.breakSlots !== undefined) {
      updates.breakSlots = input.breakSlots;
    }

    if (Object.keys(updates).length > 0) {
      await this.db
        .update(classes)
        .set(updates)
        .where(
          and(
            eq(classes.id, id),
            eq(classes.adviserId, scope.adviserId),
          ),
        );
    }

    return this.get(scope, id);
  }

  async archive(scope: OwnerScope, id: number, input: ArchiveClassInput): Promise<{ ok: true }> {
    await this.assertInSelectedYear(scope, id);

    const activeEnrolled = await this.db
      .select({ enrollmentId: enrollments.id })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          eq(enrollments.classId, id),
          eq(enrollments.schoolYearId, scope.yearId),
          eq(students.status, 'ACTIVE'),
        ),
      );

    if (activeEnrolled.length > 0) {
      if (!input.moveStudentsTo) {
        throw new AppError(ErrorCode.CLASS_HAS_STUDENTS);
      }

      const [destCls] = await this.db
        .select({ id: classes.id })
        .from(classes)
        .where(
          and(
            eq(classes.id, input.moveStudentsTo),
            eq(classes.adviserId, scope.adviserId),
            eq(classes.schoolYearId, scope.yearId),
            isNull(classes.archivedAt),
          ),
        );

      if (!destCls) {
        throw new AppError(ErrorCode.NOT_FOUND);
      }

      await this.db
        .update(enrollments)
        .set({ classId: destCls.id })
        .where(
          and(
            eq(enrollments.classId, id),
            eq(enrollments.schoolYearId, scope.yearId),
          ),
        );
    }

    await this.db
      .update(classes)
      .set({ archivedAt: new Date() })
      .where(
        and(
          eq(classes.id, id),
          eq(classes.adviserId, scope.adviserId),
        ),
      );

    return { ok: true };
  }
}
