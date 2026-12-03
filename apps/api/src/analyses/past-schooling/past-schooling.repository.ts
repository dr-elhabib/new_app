import { Inject, Injectable } from '@nestjs/common';
import {
  type PastSchoolingInput,
  type PastSchoolingResult,
  type ResolvedRule,
} from '@oriachad/shared';
import { and, eq, inArray } from 'drizzle-orm';
import type { OwnerScope } from '../../access/scope';
import type { Database, Executor } from '../../db/client';
import { DB } from '../../db/db.module';
import {
  classes,
  enrollments,
  grades,
  guidanceGroups,
  levels,
  pastSchoolingSnapshots,
  professorAssignments,
  professors,
  streams,
  students,
  users,
} from '../../db/schema/index';

@Injectable()
export class PastSchoolingRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async findAdviserSchoolType(executor: Executor = this.db, adviserId: number) {
    const [adviser] = await executor
      .select({ schoolType: users.schoolType })
      .from(users)
      .where(eq(users.id, adviserId));
    return adviser?.schoolType ?? null;
  }

  listCurrentActiveStudents(executor: Executor = this.db, scope: OwnerScope) {
    return executor
      .select({
        id: students.id,
        nameAr: students.fullName,
        classId: classes.id,
        code: classes.code,
        level: levels.code,
        stream: streams.code,
      })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .innerJoin(classes, eq(classes.id, enrollments.classId))
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.specialtyId))
      .where(
        and(
          eq(enrollments.schoolYearId, scope.yearId),
          eq(students.adviserId, scope.adviserId),
          eq(students.status, 'ACTIVE'),
        ),
      );
  }

  listCurrentActiveStudentsWithLabels(executor: Executor = this.db, scope: OwnerScope) {
    return executor
      .select({
        id: students.id,
        nameAr: students.fullName,
        classId: classes.id,
        code: classes.code,
        level: levels.code,
        levelNameAr: levels.nameAr,
        levelOrder: levels.orderIndex,
        stream: streams.code,
        streamNameAr: streams.nameAr,
      })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .innerJoin(classes, eq(classes.id, enrollments.classId))
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.specialtyId))
      .where(
        and(
          eq(enrollments.schoolYearId, scope.yearId),
          eq(students.adviserId, scope.adviserId),
          eq(students.status, 'ACTIVE'),
        ),
      );
  }

  listMarksForYear(
    executor: Executor = this.db,
    adviserId: number,
    schoolYearId: number,
    studentIds: number[],
  ) {
    if (studentIds.length === 0) return Promise.resolve([]);
    return executor
      .select({ studentId: grades.studentId, subject: grades.subjectCode, mark: grades.mark })
      .from(grades)
      .where(
        and(
          eq(grades.adviserId, adviserId),
          eq(grades.schoolYearId, schoolYearId),
          inArray(grades.studentId, studentIds),
        ),
      );
  }

  async listProfessorClasses(
    executor: Executor = this.db,
    scope: OwnerScope,
    previousYearId: number,
    studentIds: number[],
  ): Promise<PastSchoolingInput['professorClasses']> {
    if (studentIds.length === 0) return [];
    const rows = await executor
      .select({
        professorId: professors.id,
        nameAr: professors.fullName,
        subjectCode: professorAssignments.subjectCode,
        studentId: enrollments.studentId,
      })
      .from(professorAssignments)
      .innerJoin(professors, eq(professors.id, professorAssignments.professorId))
      .innerJoin(
        enrollments,
        and(
          eq(enrollments.classId, professorAssignments.classId),
          eq(enrollments.schoolYearId, previousYearId),
        ),
      )
      .where(
        and(
          eq(professorAssignments.schoolYearId, previousYearId),
          eq(professors.adviserId, scope.adviserId),
          inArray(enrollments.studentId, studentIds),
        ),
      );

    const byKey = new Map<string, PastSchoolingInput['professorClasses'][number]>();
    for (const r of rows) {
      const key = `${r.professorId}:${r.subjectCode}`;
      const entry = byKey.get(key) ?? {
        professorId: r.professorId,
        nameAr: r.nameAr,
        subjectCode: r.subjectCode,
        studentIds: [],
      };
      entry.studentIds.push(r.studentId);
      byKey.set(key, entry);
    }
    return [...byKey.values()];
  }

  async loadSnapshot(
    executor: Executor = this.db,
    scope: OwnerScope,
  ): Promise<{ result: PastSchoolingResult; resolved: ResolvedRule[]; computedAt: Date } | null> {
    const [row] = await executor
      .select({
        computedAt: pastSchoolingSnapshots.computedAt,
        payload: pastSchoolingSnapshots.payload,
      })
      .from(pastSchoolingSnapshots)
      .where(
        and(
          eq(pastSchoolingSnapshots.adviserId, scope.adviserId),
          eq(pastSchoolingSnapshots.schoolYearId, scope.yearId),
        ),
      );
    if (!row) return null;
    return {
      result: row.payload.result,
      resolved: row.payload.resolved,
      computedAt: row.computedAt,
    };
  }

  async saveSnapshot(
    executor: Executor = this.db,
    scope: OwnerScope,
    computedAt: Date,
    payload: { result: PastSchoolingResult; resolved: ResolvedRule[] },
  ): Promise<void> {
    await executor
      .insert(pastSchoolingSnapshots)
      .values({ adviserId: scope.adviserId, schoolYearId: scope.yearId, computedAt, payload })
      .onConflictDoUpdate({
        target: [pastSchoolingSnapshots.adviserId, pastSchoolingSnapshots.schoolYearId],
        set: { payload, computedAt },
      });
  }

  async setGroupDiagnosis(
    executor: Executor,
    groupId: number,
    diagnosisId: number,
  ): Promise<void> {
    await executor
      .update(guidanceGroups)
      .set({ diagnosisId })
      .where(eq(guidanceGroups.id, groupId));
  }
}
