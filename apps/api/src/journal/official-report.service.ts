import { Injectable } from '@nestjs/common';
import type {
  JournalReport,
  OfficialActivityView,
  OfficialDatedItemView,
  OfficialReportKind,
  OfficialReportView,
} from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';
import { JournalService } from './journal.service';
import {
  axisForCategory,
  progressPct,
  toActivityView,
  toLevelCounts,
  toRepeaters,
  toSectorStats,
  type ProgramActivityRow,
} from './official-report.mapper';
import { OfficialReportRepository } from './official-report.repository';

const byDate = (a: OfficialDatedItemView, b: OfficialDatedItemView): number => a.date.localeCompare(b.date);

interface TaskAxes {
  information: OfficialActivityView[];
  guidance: OfficialActivityView[];
  other: OfficialDatedItemView[];
}

/**
 * Routes tasks to their report axis. §2 lists every information task planned in the period;
 * §3 and §5 list a task only once it was worked on (any progress) by the period end.
 */
function splitByAxis(rows: ProgramActivityRow[], from: string): TaskAxes {
  const axes: TaskAxes = { information: [], guidance: [], other: [] };
  for (const row of rows) {
    const axis = axisForCategory(row.categoryCode);
    if (axis === 'information') axes.information.push(toActivityView(row));
    else if (axis === null || progressPct(row) === 0) continue;
    else if (axis === 'guidance') axes.guidance.push(toActivityView(row));
    // Dates are ISO days: the later of the two is the greater string.
    else axes.other.push({ date: row.plannedStart > from ? row.plannedStart : from, titleAr: row.titleAr });
  }
  return axes;
}

@Injectable()
export class OfficialReportService {
  constructor(
    private readonly repo: OfficialReportRepository,
    private readonly journal: JournalService,
  ) {}

  /** The journal tally by activity type over the report's period: the report's appendix. */
  tally(scope: OwnerScope, kind: OfficialReportKind, period?: string): Promise<JournalReport> {
    return this.journal.report(scope, kind, period);
  }

  async build(scope: OwnerScope, kind: OfficialReportKind, period?: string): Promise<OfficialReportView> {
    const range = await this.journal.resolvePeriod(scope, kind, period);
    const db = this.repo.executor;
    const [context, sectorRows, activityRows, sessions, interviews, followUps, councils, otherItems] =
      await Promise.all([
        this.repo.reportContext(db, scope),
        this.repo.sectorCounts(db, scope, range),
        this.repo.programActivities(db, scope, range),
        this.repo.informationSessions(db, scope, range),
        this.repo.interviewSessions(db, scope, range),
        this.repo.followUpCases(db, scope, range),
        this.repo.journalItems(db, scope, range, ['COUNCIL']),
        this.repo.journalItems(db, scope, range, ['MEETING', 'OTHER']),
      ]);
    const tasks = splitByAxis(activityRows, range.from);

    return {
      kind,
      period: range,
      schoolType: context.establishmentSchoolType ?? context.userSchoolType ?? 'SECONDARY',
      adviserName: context.adviserName,
      sector: toSectorStats(sectorRows),
      information: { students: tasks.information, sessions },
      guidance: tasks.guidance,
      care: {
        studentInterviews: toLevelCounts(interviews),
        parentInterviews: interviews.filter((s) => s.withParent).length,
        followUps: toLevelCounts(followUps),
        repeaters: toRepeaters(sectorRows),
      },
      evaluation: { councils, otherActivities: [...tasks.other, ...otherItems].sort(byDate) },
    };
  }
}
