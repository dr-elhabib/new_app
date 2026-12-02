import { AppEvents } from '../common/events.service';
import type { Database } from '../db/client';
import type { OwnerScope } from '../access/scope';
import type { JournalReport, OfficialDatedItemView, OfficialInfoSessionView } from '@oriachad/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { JournalRepository } from './journal.repository';
import { JournalService } from './journal.service';
import type { CareSessionRow, ProgramActivityRow } from './official-report.mapper';
import { OfficialReportRepository, type ReportContextRow } from './official-report.repository';
import { OfficialReportService } from './official-report.service';

const scope: OwnerScope = { adviserId: 7, yearId: 3, readOnly: false };
const range = { label: '2026-11', from: '2026-11-01', to: '2026-11-30' };

function activity(over: Partial<ProgramActivityRow>): ProgramActivityRow {
  return {
    programItemId: 1,
    titleAr: 'نشاط',
    plannedStart: '2026-11-05',
    plannedEnd: '2026-11-20',
    status: 'DONE',
    categoryCode: null,
    classCount: 0,
    doneSteps: 0,
    totalSteps: 0,
    doneByPeriodEnd: true,
    levelNamesAr: [],
    feedback: null,
    ...over,
  };
}

function session(id: number, withParent: boolean): CareSessionRow {
  return { id, kind: 'INDIVIDUAL', withParent, topicAr: null, levels: [] };
}

interface Stubs {
  context?: ReportContextRow;
  activities?: ProgramActivityRow[];
  sessions?: OfficialInfoSessionView[];
  interviews?: CareSessionRow[];
  councils?: OfficialDatedItemView[];
  otherItems?: OfficialDatedItemView[];
}

describe('OfficialReportService', () => {
  // The stubs replace every query, so the database handle is never touched.
  const db = {} as Database;
  let repo: OfficialReportRepository;
  let journal: JournalService;
  let service: OfficialReportService;

  beforeEach(() => {
    repo = new OfficialReportRepository(db);
    journal = new JournalService(new JournalRepository(db), new AppEvents());
    service = new OfficialReportService(repo, journal);
    vi.spyOn(journal, 'resolvePeriod').mockResolvedValue(range);
  });

  function stub(s: Stubs = {}): void {
    const context = s.context ?? { establishmentSchoolType: null, userSchoolType: null, adviserName: 'م' };
    vi.spyOn(repo, 'reportContext').mockResolvedValue(context);
    vi.spyOn(repo, 'sectorCounts').mockResolvedValue([]);
    vi.spyOn(repo, 'programActivities').mockResolvedValue(s.activities ?? []);
    vi.spyOn(repo, 'informationSessions').mockResolvedValue(s.sessions ?? []);
    vi.spyOn(repo, 'interviewSessions').mockResolvedValue(s.interviews ?? []);
    vi.spyOn(repo, 'followUpCases').mockResolvedValue([]);
    vi.spyOn(repo, 'journalItems').mockImplementation(async (_e, _s, _r, types) =>
      types.includes('COUNCIL') ? (s.councils ?? []) : (s.otherItems ?? []),
    );
  }

  it('resolves the period and queries with the owner scope', async () => {
    stub();

    const report = await service.build(scope, 'monthly', '2026-11');

    expect(journal.resolvePeriod).toHaveBeenCalledWith(scope, 'monthly', '2026-11');
    expect(repo.programActivities).toHaveBeenCalledWith(db, scope, range);
    expect(repo.informationSessions).toHaveBeenCalledWith(db, scope, range);
    expect(report.period).toEqual(range);
    expect(report.kind).toBe('monthly');
  });

  it('tally is the journal report of the same kind and period, owner-scoped', async () => {
    const tally: JournalReport = {
      kind: 'monthly',
      period: range,
      rows: [{ activityType: 'MEETING', count: 2, beneficiaries: 9, minutes: 120 }],
      entries: [],
    };
    vi.spyOn(journal, 'report').mockResolvedValue(tally);

    await expect(service.tally(scope, 'monthly', '2026-11')).resolves.toBe(tally);
    expect(journal.report).toHaveBeenCalledWith(scope, 'monthly', '2026-11');
  });

  it('routes tasks to their axis by category', async () => {
    stub({
      activities: [
        activity({ programItemId: 1, categoryCode: 'TCI', titleAr: 'إعلام' }),
        activity({ programItemId: 2, categoryCode: 'TC0', titleAr: 'توجيه' }),
        activity({ programItemId: 3, categoryCode: 'TCR', titleAr: 'إرشاد' }),
        activity({ programItemId: 4, categoryCode: 'TCG', titleAr: 'تكفل' }),
        activity({ programItemId: 5, categoryCode: 'TCD', titleAr: 'تشخيص', plannedStart: '2026-11-07' }),
        activity({ programItemId: 6, categoryCode: 'XYZ', titleAr: 'مجهول', plannedStart: '2026-11-08' }),
        activity({ programItemId: 7, categoryCode: null, titleAr: 'مخصص', plannedStart: '2026-11-09' }),
      ],
    });

    const report = await service.build(scope, 'monthly');

    expect(report.information.students.map((a) => a.programItemId)).toEqual([1]);
    expect(report.guidance.map((a) => a.programItemId)).toEqual([2, 3]);
    expect(report.evaluation.otherActivities.map((a) => a.titleAr)).toEqual(['تشخيص', 'مجهول', 'مخصص']);
    expect(JSON.stringify(report)).not.toContain('تكفل');
  });

  it('merges other tasks with meetings sorted by date, clamping task dates to the period start', async () => {
    stub({
      activities: [
        activity({ categoryCode: 'TCD', titleAr: 'بدأ قبل الشهر', plannedStart: '2026-10-20' }),
        activity({ programItemId: 2, categoryCode: null, titleAr: 'مخصص', plannedStart: '2026-11-14' }),
      ],
      otherItems: [
        { date: '2026-11-03', titleAr: 'اجتماع' },
        { date: '2026-11-20', titleAr: 'نشاط آخر' },
      ],
      councils: [{ date: '2026-11-12', titleAr: 'مجلس' }],
    });

    const report = await service.build(scope, 'monthly');

    expect(report.evaluation.otherActivities).toEqual([
      { date: '2026-11-01', titleAr: 'بدأ قبل الشهر' },
      { date: '2026-11-03', titleAr: 'اجتماع' },
      { date: '2026-11-14', titleAr: 'مخصص' },
      { date: '2026-11-20', titleAr: 'نشاط آخر' },
    ]);
    expect(report.evaluation.councils).toEqual([{ date: '2026-11-12', titleAr: 'مجلس' }]);
  });

  it('prints guidance and other tasks only once worked on by the period end; information keeps all', async () => {
    const untouched = { status: 'PLANNED' as const, doneByPeriodEnd: false };
    const lateDone = { status: 'DONE' as const, doneByPeriodEnd: false };
    stub({
      activities: [
        activity({ programItemId: 1, categoryCode: 'TCI', ...untouched }),
        activity({ programItemId: 2, categoryCode: 'TCI', ...lateDone }),
        activity({ programItemId: 3, categoryCode: 'TC0', ...untouched }),
        activity({ programItemId: 4, categoryCode: 'TC0', ...lateDone }),
        activity({ programItemId: 5, categoryCode: 'TC0', status: 'IN_PROGRESS', doneByPeriodEnd: false, doneSteps: 1, totalSteps: 4 }),
        activity({ programItemId: 6, categoryCode: 'TCR' }),
        activity({ programItemId: 7, categoryCode: 'TCD', titleAr: 'لم يبدأ', ...untouched }),
        activity({ programItemId: 8, categoryCode: null, titleAr: 'أنجز لاحقا', ...lateDone }),
        activity({ programItemId: 9, categoryCode: null, titleAr: 'أنجز' }),
      ],
    });

    const report = await service.build(scope, 'monthly');

    expect(report.information.students.map((a) => a.programItemId)).toEqual([1, 2]);
    expect(report.guidance.map((a) => [a.programItemId, a.progressPct])).toEqual([
      [5, 25],
      [6, 100],
    ]);
    expect(report.evaluation.otherActivities.map((a) => a.titleAr)).toEqual(['أنجز']);
  });

  it('passes information sessions through to §2', async () => {
    const sessions = [{ date: '2026-11-18', titleAr: 'حصة', audienceAr: null }];
    stub({ sessions });

    const report = await service.build(scope, 'monthly');

    expect(report.information.sessions).toEqual(sessions);
  });

  it.each([
    ['establishment', { establishmentSchoolType: 'MIDDLE', userSchoolType: 'PRIMARY' }, 'MIDDLE'],
    ['user', { establishmentSchoolType: null, userSchoolType: 'PRIMARY' }, 'PRIMARY'],
    ['default', { establishmentSchoolType: null, userSchoolType: null }, 'SECONDARY'],
  ] as const)('takes the school type from the %s', async (_source, types, expected) => {
    stub({ context: { ...types, adviserName: 'م' } });

    const report = await service.build(scope, 'monthly');

    expect(report.schoolType).toBe(expected);
  });

  it('counts each session with a parent once', async () => {
    stub({ interviews: [session(1, true), session(2, false), session(3, true)] });

    const report = await service.build(scope, 'monthly');

    expect(report.care.parentInterviews).toBe(2);
  });
});
