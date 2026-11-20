import { Inject, Injectable } from '@nestjs/common';
import {
  AppError,
  ErrorCode,
  schoolWeekOf,
  type SetupChecklist,
  type Term,
  todayInAlgiers,
  type TodayView,
  weekDates,
} from '@oriachad/shared';
import { and, eq, isNull } from 'drizzle-orm';
import { ownedBy, type OwnerScope } from '../access/scope';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import {
  classes,
  enrollments,
  programItems,
  professors,
  professorYears,
  schoolProfiles,
  schoolYears,
  staffMembers,
  terms,
} from '../db/schema/index';
import { FollowUpsService } from '../casework/follow-ups.service';
import { InterviewsService } from '../casework/interviews.service';
import { LockService } from '../grades/lock.service';
import { YearProgramService } from '../programs/year-program.service';

const OPEN_TASK_STATUSES = new Set(['PLANNED', 'IN_PROGRESS', 'PAUSED']);

@Injectable()
export class DashboardService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly program: YearProgramService,
    private readonly interviews: InterviewsService,
    private readonly followUps: FollowUpsService,
    private readonly lock: LockService,
  ) {}

  async today(scope: OwnerScope): Promise<TodayView> {
    const today = todayInAlgiers();
    const [year] = await this.db
      .select({ startsOn: schoolYears.startsOn })
      .from(schoolYears)
      .where(eq(schoolYears.id, scope.yearId));
    if (!year) throw new AppError(ErrorCode.NOT_FOUND);

    const [setup, items, staleFollowUps, interviewsToday, gradeProgress] = await Promise.all([
      this.setup(scope),
      this.program.list(scope),
      this.followUps.list(scope).then((res: any) => (Array.isArray(res) ? res : res.items).filter((r: any) => r.stale)),
      this.interviews.listOnDate(scope, today),
      this.gradeProgress(scope, today),
    ]);

    const dates = weekDates(schoolWeekOf(today, year.startsOn), year.startsOn);
    const weekStart = dates[0]!;
    const weekEnd = dates[dates.length - 1]!;

    return {
      today,
      interviewsToday,
      tasksThisWeek: items.filter(
        (i) =>
          OPEN_TASK_STATUSES.has(i.status) &&
          i.plannedStart <= weekEnd &&
          i.plannedEnd >= weekStart,
      ),
      overdueTasks: items
        .filter((i) => i.overdue)
        .sort((a, b) =>
          a.plannedEnd === b.plannedEnd ? a.id - b.id : a.plannedEnd < b.plannedEnd ? -1 : 1,
        ),
      staleFollowUps,
      gradeProgress,
      setup,
    };
  }

  private async setup(scope: OwnerScope): Promise<SetupChecklist> {
    const [profileRow, director, enrollment, classRows, professorYear, programItem] =
      await Promise.all([
        this.db
          .select({ phone: schoolProfiles.phone })
          .from(schoolProfiles)
          .where(eq(schoolProfiles.adviserId, scope.adviserId))
          .limit(1),
        this.db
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
        this.db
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
        this.db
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
        this.db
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
        this.db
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
        classRows.every(
          (c) => c.breakSlots.length > 0 || c.headTeacherProfessorId !== null,
        ),
      professors: professorYear.length > 0,
      yearProgram: programItem.length > 0,
    };
  }

  /** Percent complete for the term containing today, else the last ended term. */
  private async gradeProgress(
    scope: OwnerScope,
    today: string,
  ): Promise<TodayView['gradeProgress']> {
    const rows = await this.db
      .select({ term: terms.term, startsOn: terms.startsOn, endsOn: terms.endsOn })
      .from(terms)
      .where(eq(terms.schoolYearId, scope.yearId));
    if (rows.length === 0) return null;

    const containing = rows.find((r) => r.startsOn <= today && today <= r.endsOn);
    const lastEnded = rows
      .filter((r) => r.endsOn < today)
      .sort((a, b) => (a.endsOn < b.endsOn ? 1 : a.endsOn > b.endsOn ? -1 : 0))[0];
    const current = containing ?? lastEnded;
    if (!current) return null;

    const { locked, classes: completeness } = await this.lock.getCompleteness(
      scope,
      current.term,
    );
    const total = completeness.reduce((n, c) => n + c.subjectsTotal, 0);
    const done = completeness.reduce((n, c) => n + c.subjectsComplete, 0);
    return {
      term: current.term as Term,
      percent: total > 0 ? Math.round((done / total) * 100) : 0,
      locked,
    };
  }
}
