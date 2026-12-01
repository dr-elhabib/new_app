import { Injectable } from '@nestjs/common';
import type {
  OfficialActivityView,
  OfficialDatedItemView,
  OfficialReportKind,
  OfficialReportView,
} from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';
import { JournalService } from './journal.service';
import {
  axisForCategory,
  toActivityView,
  toLevelCounts,
  toRepeaters,
  toSectorStats,
} from './official-report.mapper';
import { OfficialReportRepository } from './official-report.repository';

const byDate = (a: OfficialDatedItemView, b: OfficialDatedItemView): number => a.date.localeCompare(b.date);

@Injectable()
export class OfficialReportService {
  constructor(
    private readonly repo: OfficialReportRepository,
    private readonly journal: JournalService,
  ) {}

  async build(scope: OwnerScope, kind: OfficialReportKind, period?: string): Promise<OfficialReportView> {
    const range = await this.journal.resolvePeriod(scope, kind, period);
    const db = this.repo.executor;
    const [context, sectorRows, activityRows, interviews, followUps, councils, otherItems] = await Promise.all([
      this.repo.reportContext(db, scope),
      this.repo.sectorCounts(db, scope, range),
      this.repo.programActivities(db, scope, range),
      this.repo.interviewSessions(db, scope, range),
      this.repo.followUpCases(db, scope, range),
      this.repo.journalItems(db, scope, range, ['COUNCIL']),
      this.repo.journalItems(db, scope, range, ['MEETING', 'OTHER']),
    ]);

    const information: OfficialActivityView[] = [];
    const guidance: OfficialActivityView[] = [];
    const otherActivities: OfficialDatedItemView[] = [];
    for (const row of activityRows) {
      const axis = axisForCategory(row.categoryCode);
      if (axis === 'information') information.push(toActivityView(row));
      else if (axis === 'guidance') guidance.push(toActivityView(row));
      else if (axis === 'other') otherActivities.push({ date: row.plannedStart, titleAr: row.titleAr });
    }

    return {
      kind,
      period: range,
      schoolType: context.establishmentSchoolType ?? context.userSchoolType ?? 'SECONDARY',
      adviserName: context.adviserName,
      sector: toSectorStats(sectorRows),
      information: { students: information },
      guidance,
      care: {
        studentInterviews: toLevelCounts(interviews),
        parentInterviews: interviews.filter((s) => s.withParent).length,
        followUps: toLevelCounts(followUps),
        repeaters: toRepeaters(sectorRows),
      },
      evaluation: { councils, otherActivities: [...otherActivities, ...otherItems].sort(byDate) },
    };
  }
}
