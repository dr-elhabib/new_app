import { Inject, Injectable } from '@nestjs/common';
import { type CardSnapshotResponse } from '@oriachad/shared';
import { and, eq, inArray } from 'drizzle-orm';
import type { OwnerScope } from '../../access/scope';
import type { Database, Executor } from '../../db/client';
import { DB } from '../../db/db.module';
import {
  analysisCardSnapshots,
  classes,
  enrollments,
  grades,
  levels,
  streams,
  students,
  subjects,
} from '../../db/schema/index';

@Injectable()
export class AnalysisCardsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async saveSnapshot(
    executor: Executor = this.db,
    scope: OwnerScope,
    computedAt: Date,
    payload: NonNullable<CardSnapshotResponse['dataset']>,
  ): Promise<void> {
    await executor
      .insert(analysisCardSnapshots)
      .values({ adviserId: scope.adviserId, schoolYearId: scope.yearId, computedAt, payload })
      .onConflictDoUpdate({
        target: [analysisCardSnapshots.adviserId, analysisCardSnapshots.schoolYearId],
        set: { payload, computedAt },
      });
  }

  async findSnapshot(executor: Executor = this.db, scope: OwnerScope) {
    const [row] = await executor
      .select({
        computedAt: analysisCardSnapshots.computedAt,
        payload: analysisCardSnapshots.payload,
      })
      .from(analysisCardSnapshots)
      .where(
        and(
          eq(analysisCardSnapshots.adviserId, scope.adviserId),
          eq(analysisCardSnapshots.schoolYearId, scope.yearId),
        ),
      );
    return row ?? null;
  }

  listClassesForYear(executor: Executor = this.db, scope: OwnerScope) {
    return executor
      .select({
        id: classes.id,
        code: classes.code,
        levelId: classes.levelId,
        levelCode: levels.code,
        levelNameAr: levels.nameAr,
        schoolType: levels.schoolType,
        specialtyId: classes.specialtyId,
        streamNameAr: streams.nameAr,
      })
      .from(classes)
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.specialtyId))
      .where(and(eq(classes.adviserId, scope.adviserId), eq(classes.schoolYearId, scope.yearId)));
  }

  listActiveStudentsForYear(executor: Executor = this.db, scope: OwnerScope) {
    return executor
      .select({ id: students.id, nameAr: students.fullName, classId: enrollments.classId })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          eq(enrollments.schoolYearId, scope.yearId),
          eq(students.adviserId, scope.adviserId),
          eq(students.status, 'ACTIVE'),
        ),
      );
  }

  listGradesForYears(
    executor: Executor = this.db,
    adviserId: number,
    studentIds: number[],
    yearIds: number[],
  ) {
    if (studentIds.length === 0 || yearIds.length === 0) return Promise.resolve([]);
    return executor
      .select({
        studentId: grades.studentId,
        schoolYearId: grades.schoolYearId,
        term: grades.term,
        subject: grades.subjectCode,
        mark: grades.mark,
        isAbsent: grades.isAbsent,
      })
      .from(grades)
      .where(
        and(
          eq(grades.adviserId, adviserId),
          inArray(grades.studentId, studentIds),
          inArray(grades.schoolYearId, yearIds),
        ),
      );
  }

  listReferenceMetadata(executor: Executor = this.db) {
    return Promise.all([
      executor.select({ code: subjects.code, nameAr: subjects.nameAr }).from(subjects),
      executor.select({ id: levels.id, code: levels.code, nameAr: levels.nameAr }).from(levels),
      executor.select({ id: streams.id, code: streams.code, nameAr: streams.nameAr }).from(streams),
    ]);
  }
}
