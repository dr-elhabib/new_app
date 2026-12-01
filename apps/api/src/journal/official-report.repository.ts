import { Inject, Injectable } from '@nestjs/common';
import type { SchoolType } from '@oriachad/shared';
import { and, asc, eq, gte, inArray, isNull, lte, ne, or, sql } from 'drizzle-orm';
import { ownedBy, type OwnerScope } from '../access/scope';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import {
  classes,
  enrollments,
  establishments,
  levels,
  programItems,
  streams,
  students,
  taskStepSnapshots,
  tcCategories,
  technicalCards,
  users,
} from '../db/schema/index';
import type { ProgramActivityRow, SectorCountRow } from './official-report.mapper';

export interface ReportContextRow {
  establishmentSchoolType: SchoolType | null;
  userSchoolType: SchoolType | null;
  adviserName: string;
}

interface DateRange {
  from: string;
  to: string;
}

@Injectable()
export class OfficialReportRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async reportContext(executor: Executor, scope: OwnerScope): Promise<ReportContextRow> {
    const [row] = await executor
      .select({
        establishmentSchoolType: establishments.schoolType,
        userSchoolType: users.schoolType,
        adviserName: users.fullName,
      })
      .from(users)
      .leftJoin(establishments, eq(establishments.id, users.establishmentId))
      .where(eq(users.id, scope.adviserId))
      .limit(1);
    return row ?? { establishmentSchoolType: null, userSchoolType: null, adviserName: '' };
  }

  /** Enrolled students by level, stream, sex and repeating; leavers stay until the day they left. */
  async sectorCounts(executor: Executor, scope: OwnerScope, range: DateRange): Promise<SectorCountRow[]> {
    const count = sql<number>`count(*)::int`;
    return executor
      .select({
        levelCode: levels.code,
        levelNameAr: levels.nameAr,
        levelOrder: levels.orderIndex,
        streamCode: streams.code,
        streamNameAr: streams.nameAr,
        sex: students.sex,
        repeating: enrollments.repeating,
        count,
      })
      .from(enrollments)
      .innerJoin(classes, eq(classes.id, enrollments.classId))
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .leftJoin(streams, eq(streams.id, classes.specialtyId))
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          eq(enrollments.schoolYearId, scope.yearId),
          ownedBy(classes, scope),
          isNull(classes.archivedAt),
          or(isNull(students.leftOn), gte(students.leftOn, range.from)),
        ),
      )
      .groupBy(levels.code, levels.nameAr, levels.orderIndex, streams.code, streams.nameAr, students.sex, enrollments.repeating)
      .orderBy(asc(levels.orderIndex), asc(streams.code), asc(students.sex), asc(enrollments.repeating));
  }

  /** Non-cancelled program items overlapping the range, with category, step progress and levels. */
  async programActivities(executor: Executor, scope: OwnerScope, range: DateRange): Promise<ProgramActivityRow[]> {
    const steps = executor
      .select({
        programItemId: taskStepSnapshots.programItemId,
        totalSteps: sql<number>`count(*)::int`.as('total_steps'),
        doneSteps: sql<number>`count(${taskStepSnapshots.doneOn})::int`.as('done_steps'),
      })
      .from(taskStepSnapshots)
      .innerJoin(programItems, eq(programItems.id, taskStepSnapshots.programItemId))
      .where(
        and(
          ownedBy(programItems, scope),
          isNull(programItems.archivedAt),
          ne(programItems.status, 'CANCELLED'),
          lte(programItems.plannedStart, range.to),
          gte(programItems.plannedEnd, range.from),
        ),
      )
      .groupBy(taskStepSnapshots.programItemId)
      .as('steps');

    const items = await executor
      .select({
        programItemId: programItems.id,
        titleAr: programItems.titleAr,
        plannedStart: programItems.plannedStart,
        plannedEnd: programItems.plannedEnd,
        status: programItems.status,
        categoryCode: tcCategories.code,
        classIds: programItems.classIds,
        classCount: sql<number>`jsonb_array_length(${programItems.classIds})::int`,
        totalSteps: sql<number>`coalesce(${steps.totalSteps}, 0)::int`,
        doneSteps: sql<number>`coalesce(${steps.doneSteps}, 0)::int`,
        feedback: programItems.feedback,
      })
      .from(programItems)
      .leftJoin(technicalCards, eq(technicalCards.id, programItems.technicalCardId))
      .leftJoin(tcCategories, eq(tcCategories.id, technicalCards.categoryId))
      .leftJoin(steps, eq(steps.programItemId, programItems.id))
      .where(
        and(
          ownedBy(programItems, scope),
          isNull(programItems.archivedAt),
          ne(programItems.status, 'CANCELLED'),
          lte(programItems.plannedStart, range.to),
          gte(programItems.plannedEnd, range.from),
        ),
      )
      .orderBy(asc(programItems.plannedStart), asc(programItems.id));

    const levelByClass = await this.levelNamesByClass(executor, scope, items.flatMap((i) => i.classIds));

    return items.map(({ classIds, ...item }) => {
      const unique = new Map<string, number>();
      for (const id of classIds) {
        const level = levelByClass.get(id);
        if (level) unique.set(level.nameAr, level.order);
      }
      const levelNamesAr = [...unique].sort((a, b) => a[1] - b[1]).map(([name]) => name);
      return { ...item, levelNamesAr };
    });
  }

  /** One query for every referenced class: class id → its level. */
  private async levelNamesByClass(
    executor: Executor,
    scope: OwnerScope,
    classIds: number[],
  ): Promise<Map<number, NamedLevel>> {
    const ids = [...new Set(classIds)];
    if (ids.length === 0) return new Map();
    const rows = await executor
      .select({ id: classes.id, nameAr: levels.nameAr, order: levels.orderIndex })
      .from(classes)
      .innerJoin(levels, eq(levels.id, classes.levelId))
      .where(and(ownedBy(classes, scope), inArray(classes.id, ids)));
    const byClass = new Map<number, NamedLevel>();
    for (const row of rows) byClass.set(row.id, { nameAr: row.nameAr, order: row.order });
    return byClass;
  }
}

interface NamedLevel {
  nameAr: string;
  order: number;
}
