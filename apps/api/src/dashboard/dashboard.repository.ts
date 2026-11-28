import { Inject, Injectable } from '@nestjs/common';
import { type SetupChecklist } from '@oriachad/shared';
import { and, eq, isNotNull, isNull } from 'drizzle-orm';
import { ownedBy, type OwnerScope } from '../access/scope';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import {
  classes,
  enrollments,
  establishments,
  professorYears,
  professors,
  programItems,
  schoolProfiles,
  schoolYears,
  staffMembers,
  terms,
  users,
  weekSlots,
} from '../db/schema/index';

@Injectable()
export class DashboardRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async findYearStartsOn(executor: Executor = this.db, yearId: number): Promise<string | null> {
    const [year] = await executor
      .select({ startsOn: schoolYears.startsOn })
      .from(schoolYears)
      .where(eq(schoolYears.id, yearId));
    return year?.startsOn ?? null;
  }

  async listWeekSlotProgramItemIds(
    executor: Executor = this.db,
    scope: OwnerScope,
    week: number,
  ): Promise<Set<number>> {
    const rows = await executor
      .select({ programItemId: weekSlots.programItemId })
      .from(weekSlots)
      .where(
        and(
          ownedBy(weekSlots, scope),
          eq(weekSlots.week, week),
          isNotNull(weekSlots.programItemId),
        ),
      );
    return new Set(rows.map((r) => r.programItemId).filter((id): id is number => id !== null));
  }

  async getSetupChecklist(
    executor: Executor = this.db,
    scope: OwnerScope,
  ): Promise<SetupChecklist> {
    const [profileRow, director, enrollment, classRows, professorYear, programItem] =
      await Promise.all([
        executor
          .select({ phone: schoolProfiles.phone })
          .from(schoolProfiles)
          .where(eq(schoolProfiles.adviserId, scope.adviserId))
          .limit(1),
        executor
          .select({ id: staffMembers.id })
          .from(staffMembers)
          .where(
            and(
              eq(staffMembers.adviserId, scope.adviserId),
              eq(staffMembers.schoolYearId, scope.yearId),
              eq(staffMembers.role, 'DIRECTOR'),
              isNull(staffMembers.archivedAt),
            ),
          )
          .limit(1),
        executor
          .select({ id: enrollments.id })
          .from(enrollments)
          .innerJoin(classes, eq(classes.id, enrollments.classId))
          .where(
            and(
              eq(enrollments.schoolYearId, scope.yearId),
              eq(classes.adviserId, scope.adviserId),
              isNull(classes.archivedAt),
            ),
          )
          .limit(1),
        executor
          .select({
            breakSlots: classes.breakSlots,
            headTeacherProfessorId: classes.headTeacherProfessorId,
          })
          .from(classes)
          .where(
            and(
              eq(classes.adviserId, scope.adviserId),
              eq(classes.schoolYearId, scope.yearId),
              isNull(classes.archivedAt),
            ),
          ),
        executor
          .select({ id: professorYears.id })
          .from(professorYears)
          .innerJoin(professors, eq(professors.id, professorYears.professorId))
          .where(
            and(
              eq(professors.adviserId, scope.adviserId),
              eq(professorYears.schoolYearId, scope.yearId),
            ),
          )
          .limit(1),
        executor
          .select({ id: programItems.id })
          .from(programItems)
          .where(and(ownedBy(programItems, scope), isNull(programItems.archivedAt)))
          .limit(1),
      ]);

    return {
      profile: ((profileRow[0]?.phone ?? '') as string).trim() !== '',
      staff: director.length > 0,
      students: enrollment.length > 0,
      classes:
        classRows.length > 0 &&
        classRows.every((c) => c.breakSlots.length > 0 || c.headTeacherProfessorId !== null),
      professors: professorYear.length > 0,
      yearProgram: programItem.length > 0,
    };
  }

  listTermsForYear(executor: Executor = this.db, yearId: number) {
    return executor
      .select({ term: terms.term, startsOn: terms.startsOn, endsOn: terms.endsOn })
      .from(terms)
      .where(eq(terms.schoolYearId, yearId));
  }

  async findAdviserAndSchoolName(
    executor: Executor = this.db,
    adviserId: number,
  ): Promise<{ adviserName: string | null; schoolName: string | null }> {
    const [row] = await executor
      .select({
        adviserName: users.fullName,
        schoolName: establishments.name,
      })
      .from(users)
      .leftJoin(establishments, eq(establishments.id, users.establishmentId))
      .where(eq(users.id, adviserId))
      .limit(1);
    return {
      adviserName: row?.adviserName ?? null,
      schoolName: row?.schoolName ?? null,
    };
  }
}
