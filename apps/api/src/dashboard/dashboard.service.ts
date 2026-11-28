import { Injectable } from '@nestjs/common';
import {
  AppError,
  ErrorCode,
  schoolWeekOf,
  type Term,
  todayInAlgiers,
  type TodayView,
  weekDates,
} from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';
import { FollowUpsService } from '../casework/follow-ups.service';
import { InterviewsService } from '../casework/interviews.service';
import { LockService } from '../grades/lock.service';
import { YearProgramService } from '../programs/year-program.service';
import { DashboardRepository } from './dashboard.repository';

const OPEN_TASK_STATUSES = new Set(['PLANNED', 'IN_PROGRESS', 'PAUSED']);

@Injectable()
export class DashboardService {
  constructor(
    private readonly repo: DashboardRepository,
    private readonly program: YearProgramService,
    private readonly interviews: InterviewsService,
    private readonly followUps: FollowUpsService,
    private readonly lock: LockService,
  ) {}

  async today(scope: OwnerScope): Promise<TodayView> {
    const today = todayInAlgiers();
    const startsOn = await this.repo.findYearStartsOn(this.repo.executor, scope.yearId);
    if (!startsOn) throw new AppError(ErrorCode.NOT_FOUND);

    const currentSchoolWeek = Math.max(1, schoolWeekOf(today, startsOn));
    const [identity, setup, items, staleFollowUps, interviewsToday, gradeProgress, weekSlotItemIds] =
      await Promise.all([
        this.repo.findAdviserAndSchoolName(this.repo.executor, scope.adviserId),
        this.repo.getSetupChecklist(this.repo.executor, scope),
        this.program.list(scope),
        this.followUps
          .list(scope)
          .then((res) => (Array.isArray(res) ? res : res.items).filter((r) => r.stale)),
        this.interviews.listOnDate(scope, today),
        this.gradeProgress(scope, today),
        this.repo.listWeekSlotProgramItemIds(this.repo.executor, scope, currentSchoolWeek),
      ]);

    const dates = weekDates(currentSchoolWeek, startsOn);
    const weekStart = dates[0]!;
    const weekEnd = dates[dates.length - 1]!;
    const currentMonth = Number(today.slice(5, 7));
    const currentWeekOfMonth = Math.min(4, Math.ceil(Number(today.slice(8, 10)) / 7));

    return {
      today,
      adviserName: identity.adviserName,
      schoolName: identity.schoolName,
      interviewsToday,
      tasksThisWeek: items.filter(
        (i) =>
          OPEN_TASK_STATUSES.has(i.status) &&
          (Boolean(i.isPermanent) ||
            (i.plannedStart <= weekEnd && i.plannedEnd >= weekStart) ||
            (i.runMonth === currentMonth && i.runWeek === currentWeekOfMonth) ||
            weekSlotItemIds.has(i.id)),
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

  /** Percent complete for the term containing today, else the last ended term. */
  private async gradeProgress(
    scope: OwnerScope,
    today: string,
  ): Promise<TodayView['gradeProgress']> {
    const rows = await this.repo.listTermsForYear(this.repo.executor, scope.yearId);
    if (rows.length === 0) return null;

    const containing = rows.find((r) => r.startsOn <= today && today <= r.endsOn);
    const lastEnded = rows
      .filter((r) => r.endsOn < today)
      .sort((a, b) => (a.endsOn < b.endsOn ? 1 : a.endsOn > b.endsOn ? -1 : 0))[0];
    const current = containing ?? lastEnded;
    if (!current) return null;

    const { locked, classes: completeness } = await this.lock.getCompleteness(scope, current.term);
    const total = completeness.reduce((n, c) => n + c.subjectsTotal, 0);
    const done = completeness.reduce((n, c) => n + c.subjectsComplete, 0);
    const classesDone = completeness.filter(
      (c) => c.subjectsTotal > 0 && c.subjectsComplete >= c.subjectsTotal,
    ).length;
    return {
      term: current.term as Term,
      percent: total > 0 ? Math.round((done / total) * 100) : 0,
      locked,
      classesDone,
      classesTotal: completeness.length,
    };
  }
}
