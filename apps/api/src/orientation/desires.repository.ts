import { Inject, Injectable } from '@nestjs/common';
import type { OrientationOptionView } from '@oriachad/shared';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import type { OwnerScope } from '../access/scope';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import {
  adviserSpecialties,
  classes,
  desires,
  enrollments,
  levels,
  orientationOptions,
  orientationSettings,
  streams,
  students,
} from '../db/schema/index';

export interface OwnedOrientationClassRow {
  id: number;
  code: string;
  levelCode: string;
  sourceStreamCode: string | null;
}

export interface ClassStudentRow {
  studentId: number;
  studentNameAr: string;
  birthDate: string;
}

export interface StoredDesireRow {
  studentId: number;
  rank: number;
  optionId: number;
  optionNameAr: string;
  optionType: 'STREAM' | 'VOCATIONAL_EDUCATION' | 'VOCATIONAL_TRAINING';
}

function toOptionView(row: typeof orientationOptions.$inferSelect): OrientationOptionView {
  return {
    id: row.id,
    levelCode: row.levelCode,
    sourceStreamCode: row.sourceStreamCode,
    type: row.type,
    targetStreamId: row.targetStreamId,
    targetSpecialtyId: row.targetSpecialtyId,
    nameAr: row.nameAr,
    orderIndex: row.orderIndex,
  };
}

@Injectable()
export class DesiresRepository {
  constructor(@Inject(DB) readonly db: Database) {}

  async findOwnedOrientationClass(
    executor: Database,
    scope: OwnerScope,
    classId: number,
  ): Promise<OwnedOrientationClassRow | null> {
    const [row] = await executor
      .select({
        id: classes.id,
        code: classes.code,
        levelCode: levels.code,
        sourceStreamCode: streams.code,
      })
      .from(classes)
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.streamId))
      .where(
        and(
          eq(classes.id, classId),
          eq(classes.adviserId, scope.adviserId),
          eq(classes.schoolYearId, scope.yearId),
          isNull(classes.archivedAt),
        ),
      );
    return row ?? null;
  }

  async listActiveStudentsInClass(
    executor: Database,
    scope: OwnerScope,
    classId: number,
  ): Promise<ClassStudentRow[]> {
    return executor
      .select({
        studentId: students.id,
        studentNameAr: students.fullName,
        birthDate: students.birthDate,
      })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          eq(students.adviserId, scope.adviserId),
          eq(enrollments.schoolYearId, scope.yearId),
          eq(enrollments.classId, classId),
          eq(students.status, 'ACTIVE'),
        ),
      )
      .orderBy(asc(students.fullName), asc(students.id));
  }

  async listDesiresForStudents(
    executor: Database,
    scope: OwnerScope,
    studentIds: number[],
  ): Promise<StoredDesireRow[]> {
    if (studentIds.length === 0) return [];
    return executor
      .select({
        studentId: desires.studentId,
        rank: desires.rank,
        optionId: desires.optionId,
        optionNameAr: orientationOptions.nameAr,
        optionType: orientationOptions.type,
      })
      .from(desires)
      .innerJoin(orientationOptions, eq(orientationOptions.id, desires.optionId))
      .where(
        and(
          eq(desires.adviserId, scope.adviserId),
          eq(desires.schoolYearId, scope.yearId),
          inArray(desires.studentId, studentIds),
        ),
      )
      .orderBy(asc(desires.rank));
  }

  async listOptionsForLevelAndStream(
    executor: Database,
    levelCode: string,
    sourceStreamCode: string | null,
  ): Promise<OrientationOptionView[]> {
    const rows = await executor
      .select()
      .from(orientationOptions)
      .where(
        and(
          eq(orientationOptions.levelCode, levelCode),
          sourceStreamCode !== null
            ? eq(orientationOptions.sourceStreamCode, sourceStreamCode)
            : isNull(orientationOptions.sourceStreamCode),
        ),
      )
      .orderBy(asc(orientationOptions.orderIndex), asc(orientationOptions.id));
    return rows.map(toOptionView);
  }

  async findOptionById(
    executor: Database,
    optionId: number,
  ): Promise<OrientationOptionView | null> {
    const [row] = await executor
      .select()
      .from(orientationOptions)
      .where(eq(orientationOptions.id, optionId));
    return row ? toOptionView(row) : null;
  }

  async listOfferedSpecialtyIds(executor: Database, adviserId: number): Promise<Set<number>> {
    const rows = await executor
      .select({ specialtyId: adviserSpecialties.specialtyId })
      .from(adviserSpecialties)
      .where(eq(adviserSpecialties.adviserId, adviserId));
    return new Set(rows.map((r) => r.specialtyId));
  }

  async getOrientationSettingsBody(
    executor: Database,
    scope: OwnerScope,
  ): Promise<Record<string, unknown> | null> {
    const [row] = await executor
      .select({ body: orientationSettings.body })
      .from(orientationSettings)
      .where(
        and(
          eq(orientationSettings.adviserId, scope.adviserId),
          eq(orientationSettings.schoolYearId, scope.yearId),
        ),
      );
    return row ? row.body : null;
  }

  async upsertOrientationSettingsBody(
    executor: Database,
    scope: OwnerScope,
    body: Record<string, unknown>,
  ): Promise<void> {
    const [existing] = await executor
      .select({ id: orientationSettings.id, version: orientationSettings.version })
      .from(orientationSettings)
      .where(
        and(
          eq(orientationSettings.adviserId, scope.adviserId),
          eq(orientationSettings.schoolYearId, scope.yearId),
        ),
      );

    if (existing) {
      await executor
        .update(orientationSettings)
        .set({
          body,
          version: existing.version + 1,
          updatedAt: new Date(),
        })
        .where(eq(orientationSettings.id, existing.id));
    } else {
      await executor.insert(orientationSettings).values({
        adviserId: scope.adviserId,
        schoolYearId: scope.yearId,
        body,
        version: 1,
        updatedAt: new Date(),
      });
    }
  }

  async isOptionReferencedInDesires(
    executor: Database,
    scope: OwnerScope,
    optionId: number,
  ): Promise<boolean> {
    const [row] = await executor
      .select({ id: desires.id })
      .from(desires)
      .where(
        and(
          eq(desires.adviserId, scope.adviserId),
          eq(desires.schoolYearId, scope.yearId),
          eq(desires.optionId, optionId),
        ),
      )
      .limit(1);
    return row !== undefined;
  }

  async listInUseOptionIds(
    executor: Database,
    scope: OwnerScope,
    optionIds: number[],
  ): Promise<Set<number>> {
    if (optionIds.length === 0) return new Set();
    const rows = await executor
      .selectDistinct({ optionId: desires.optionId })
      .from(desires)
      .where(
        and(
          eq(desires.adviserId, scope.adviserId),
          eq(desires.schoolYearId, scope.yearId),
          inArray(desires.optionId, optionIds),
        ),
      );
    return new Set(rows.map((r) => r.optionId));
  }

  async replaceStudentDesires(
    executor: Database,
    scope: OwnerScope,
    studentIds: number[],
    rowsToInsert: Array<{ studentId: number; rank: number; optionId: number }>,
  ): Promise<void> {
    if (studentIds.length === 0) return;

    await executor
      .delete(desires)
      .where(
        and(
          eq(desires.adviserId, scope.adviserId),
          eq(desires.schoolYearId, scope.yearId),
          inArray(desires.studentId, studentIds),
        ),
      );

    if (rowsToInsert.length > 0) {
      const now = new Date();
      await executor.insert(desires).values(
        rowsToInsert.map((r) => ({
          adviserId: scope.adviserId,
          schoolYearId: scope.yearId,
          studentId: r.studentId,
          rank: r.rank,
          optionId: r.optionId,
          updatedAt: now,
        })),
      );
    }
  }
}
