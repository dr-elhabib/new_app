import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  JOURNAL_ACTIVITY_AR,
  SchoolType,
  TaskStatus,
  type JournalReport,
  type OfficialReportView,
  type PrintHeader,
  type SectorGroupView,
} from '@oriachad/shared';
import { OfficialReport } from './OfficialReport';

const header: PrintHeader = {
  wilaya: 'الوادي',
  establishmentName: 'ثانوية الأمير عبد القادر',
  schoolYearLabel: '2026/2027',
  documentTitle: '',
};

const tally: JournalReport = {
  kind: 'monthly',
  period: { label: '2026-11', from: '2026-11-01', to: '2026-11-30' },
  rows: [{ activityType: 'INFORMATION_SESSION', count: 7, beneficiaries: 120, minutes: 300 }],
  entries: [],
};

function makeReport(over: Partial<OfficialReportView> = {}): OfficialReportView {
  return {
    kind: 'monthly',
    period: { label: '2026-11', from: '2026-11-01', to: '2026-11-30' },
    schoolType: SchoolType.SECONDARY,
    adviserName: 'سعاد بن علي',
    sector: { levels: [] },
    information: { students: [], sessions: [] },
    guidance: [],
    care: {
      studentInterviews: [],
      parentInterviews: 0,
      followUps: [],
      repeaters: { total: 0, girls: 0 },
    },
    evaluation: { councils: [], otherActivities: [] },
    ...over,
  };
}

function group(over: Partial<SectorGroupView>): SectorGroupView {
  return {
    streamCode: null,
    streamNameAr: null,
    girls: 0,
    boys: 0,
    total: 0,
    repeatGirls: 0,
    repeatBoys: 0,
    repeatTotal: 0,
    ...over,
  };
}

function renderReport(report: OfficialReportView) {
  return render(<OfficialReport report={report} header={header} tally={tally} />);
}

/** Text of every data cell in the row whose row header is `name` (first match). */
function rowValues(table: HTMLElement, name: string): string[] {
  const row = within(table).getAllByRole('rowheader', { name })[0]!.closest('tr')!;
  return within(row)
    .getAllByRole('cell')
    .map((c) => c.textContent ?? '');
}

describe('OfficialReport', () => {
  it('secondary sector table shows the official stream columns', () => {
    renderReport(
      makeReport({
        sector: {
          levels: [
            {
              levelCode: '2AS',
              levelNameAr: 'ثانية ثانوي',
              groups: [
                group({ streamCode: 'SE', streamNameAr: 'علوم تجريبية', girls: 2, boys: 1, total: 3 }),
                group({ streamCode: null, streamNameAr: null, girls: 4, boys: 5, total: 9 }),
              ],
            },
          ],
        },
      }),
    );

    const table = screen.getByRole('table', { name: 'إحصائيات قطاع التدخل' });
    expect(within(table).getByRole('columnheader', { name: 'الشعبة' })).toBeInTheDocument();
    for (const stream of ['ج م ع وتك', 'ج م آداب', 'علوم تجريبية', 'تقني رياضي']) {
      expect(within(table).getAllByRole('rowheader', { name: stream }).length).toBeGreaterThan(0);
    }
    // 2AS comes before 3AS, so the first «علوم تجريبية» row is 2AS.
    expect(rowValues(table, 'علوم تجريبية')).toEqual(['2', '1', '3', '0', '0', '0']);
    // 3AS has no data: its fixed columns render 0.
    expect(within(table).getAllByRole('rowheader', { name: 'علوم تجريبية' })).toHaveLength(2);
    expect(rowValues(table, 'غير محدد')).toEqual(['4', '5', '9', '0', '0', '0']);
    expect(within(table).queryByText('لغات أجنبية')).not.toBeInTheDocument();
  });

  it('secondary sector table appends a foreign-languages group only when the data has it', () => {
    renderReport(
      makeReport({
        sector: {
          levels: [
            {
              levelCode: '3AS',
              levelNameAr: 'ثالثة ثانوي',
              groups: [group({ streamCode: 'LE', streamNameAr: 'لغات أجنبية', girls: 6, boys: 2, total: 8 })],
            },
          ],
        },
      }),
    );

    const table = screen.getByRole('table', { name: 'إحصائيات قطاع التدخل' });
    expect(rowValues(table, 'لغات أجنبية')).toEqual(['6', '2', '8', '0', '0', '0']);
  });

  it('middle layout lists 1AM–4AM without streams', () => {
    renderReport(
      makeReport({
        schoolType: SchoolType.MIDDLE,
        sector: {
          levels: [
            {
              levelCode: '2AM',
              levelNameAr: 'ثانية متوسط',
              groups: [group({ girls: 10, boys: 12, total: 22, repeatGirls: 1, repeatBoys: 2, repeatTotal: 3 })],
            },
          ],
        },
      }),
    );

    const table = screen.getByRole('table', { name: 'إحصائيات قطاع التدخل' });
    for (const level of ['أولى متوسط', 'ثانية متوسط', 'ثالثة متوسط', 'رابعة متوسط']) {
      expect(within(table).getByRole('rowheader', { name: level })).toBeInTheDocument();
    }
    expect(rowValues(table, 'ثانية متوسط')).toEqual(['10', '12', '22', '1', '2', '3']);
    expect(within(table).queryByRole('columnheader', { name: 'الشعبة' })).not.toBeInTheDocument();
    expect(screen.getByText('تحليل نتائج شهادة التعليم المتوسط')).toBeInTheDocument();
    expect(screen.queryByText('تحليل نتائج شهادة البكالوريا')).not.toBeInTheDocument();
  });

  it('secondary exam block is the bac, for the previous session', () => {
    renderReport(makeReport());

    expect(screen.getByText('تحليل نتائج شهادة البكالوريا')).toBeInTheDocument();
    expect(screen.getByText(/دورة 2025\/2026/)).toBeInTheDocument();
  });

  it('primary has no exam block', () => {
    renderReport(makeReport({ schoolType: SchoolType.PRIMARY }));

    expect(screen.queryByText('تحليل نتائج شهادة البكالوريا')).not.toBeInTheDocument();
    expect(screen.queryByText('تحليل نتائج شهادة التعليم المتوسط')).not.toBeInTheDocument();
  });

  it('empty month renders every section with blank rows', () => {
    renderReport(makeReport());

    for (const heading of [
      'إحصائيات قطاع التدخل',
      'محور الإعلام',
      'محور التوجيه المدرسي',
      'محور التكفل النفسي والمتابعة النفسية',
      'محور التقويم',
    ]) {
      expect(screen.getByRole('heading', { name: new RegExp(heading) })).toBeInTheDocument();
    }
    const students = screen.getByRole('table', { name: 'إعلام التلاميذ' });
    expect(within(students).getAllByTestId('blank-row')).toHaveLength(3);
    const teachers = screen.getByRole('table', { name: 'إعلام الأساتذة' });
    expect(within(teachers).getAllByTestId('blank-row')).toHaveLength(3);
    const guidance = screen.getByRole('table', { name: 'محور التوجيه المدرسي' });
    expect(within(guidance).getAllByTestId('blank-row')).toHaveLength(3);
    // The sector table still shows its fixed rows, at 0.
    const sector = screen.getByRole('table', { name: 'إحصائيات قطاع التدخل' });
    expect(rowValues(sector, 'ج م ع وتك')).toEqual(['0', '0', '0', '0', '0', '0']);
  });

  it('cover and monthly sub-header carry the adviser and period, not the document title', () => {
    renderReport(makeReport());

    // The title is EditableDocument's documentTitle (the page h1); the report must not repeat it.
    expect(screen.queryByText('التقرير الشهري لنشاطات مستشاري التوجيه')).not.toBeInTheDocument();
    expect(screen.getByText('مستشار(ة) التوجيه: سعاد بن علي')).toBeInTheDocument();
    expect(screen.getByText('تقرير نشاطات لشهر "نوفمبر 2026"')).toBeInTheDocument();
    expect(screen.getByText(/^الوادي في: /)).toBeInTheDocument();
  });

  it('term sub-header names the term without «لشهر»', () => {
    renderReport(
      makeReport({ kind: 'term', period: { label: 'T1', from: '2026-09-07', to: '2026-12-17' } }),
    );

    expect(screen.getByText('تقرير نشاطات الفصل الأول')).toBeInTheDocument();
    expect(screen.queryByText(/لشهر/)).not.toBeInTheDocument();
  });

  it('middle care axis uses 1AM for the new-students sample and 1AM–4AM interview rows', () => {
    renderReport(makeReport({ schoolType: SchoolType.MIDDLE }));

    expect(screen.getByRole('table', { name: 'عينة التلاميذ الجدد (أولى متوسط)' })).toBeInTheDocument();
    const interviews = screen.getByRole('table', { name: 'المقابلات مع التلاميذ' });
    const levels = within(interviews)
      .getAllByRole('rowheader')
      .map((h) => h.textContent);
    expect(levels).toEqual(['أولى متوسط', 'ثانية متوسط', 'ثالثة متوسط', 'رابعة متوسط', 'مج']);
  });

  it('information activities fill the students table', () => {
    renderReport(
      makeReport({
        information: {
          students: [
            {
              programItemId: 41,
              titleAr: 'التعريف بالشعب',
              plannedStart: '2026-11-03',
              plannedEnd: '2026-11-20',
              status: TaskStatus.IN_PROGRESS,
              progressPct: 60,
              classCount: 4,
              audienceAr: 'أولى ثانوي',
              feedback: 'تفاعل جيد',
            },
          ],
          sessions: [],
        },
      }),
    );

    const table = screen.getByRole('table', { name: 'إعلام التلاميذ' });
    expect(within(table).queryAllByTestId('blank-row')).toHaveLength(0);
    expect(within(table).getByText('التعريف بالشعب')).toBeInTheDocument();
    expect(within(table).getByText('أولى ثانوي')).toBeInTheDocument();
    expect(within(table).getByText('4')).toBeInTheDocument();
    expect(within(table).getByText('تفاعل جيد')).toBeInTheDocument();
  });

  it('journal information sessions follow the information tasks in the students table', () => {
    renderReport(
      makeReport({
        information: {
          students: [
            {
              programItemId: 41,
              titleAr: 'التعريف بالشعب',
              plannedStart: '2026-11-03',
              plannedEnd: '2026-11-20',
              status: TaskStatus.IN_PROGRESS,
              progressPct: 60,
              classCount: 4,
              audienceAr: 'أولى ثانوي',
              feedback: null,
            },
          ],
          sessions: [
            { date: '2026-11-18', titleAr: 'حصة الجامعة', audienceAr: 'تلاميذ 3 ثانوي' },
            { date: '2026-11-25', titleAr: 'حصة الأولياء', audienceAr: null },
          ],
        },
      }),
    );

    const table = screen.getByRole('table', { name: 'إعلام التلاميذ' });
    expect(within(table).queryAllByTestId('blank-row')).toHaveLength(0);
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(3);
    const cells = (row: HTMLElement) =>
      within(row)
        .getAllByRole('cell')
        .map((c) => c.textContent ?? '');
    expect(cells(rows[0]!)[5]).toBe('التعريف بالشعب');
    const [n, audience, groups, pct, period, content, means, notes] = cells(rows[1]!);
    expect(n).toBe('2');
    expect(audience).toBe('تلاميذ 3 ثانوي');
    expect([groups, pct, means, notes]).toEqual(['', '', '', '']);
    expect(period).toMatch(/18/);
    expect(content).toBe('حصة الجامعة');
    expect(cells(rows[2]!).slice(0, 2)).toEqual(['3', '']);
    expect(cells(rows[2]!)[5]).toBe('حصة الأولياء');
  });

  it('information sessions alone fill the students table', () => {
    renderReport(
      makeReport({
        information: { students: [], sessions: [{ date: '2026-11-18', titleAr: 'حصة', audienceAr: null }] },
      }),
    );

    const table = screen.getByRole('table', { name: 'إعلام التلاميذ' });
    expect(within(table).queryAllByTestId('blank-row')).toHaveLength(0);
    expect(within(table).getByText('حصة')).toBeInTheDocument();
  });

  it('care and evaluation data are printed', () => {
    renderReport(
      makeReport({
        care: {
          studentInterviews: [
            { levelCode: '2AS', levelNameAr: 'ثانية ثانوي', count: 4, topicsAr: ['قلق الامتحان', 'تأخر دراسي'] },
            { levelCode: null, levelNameAr: 'غير محدد', count: 1, topicsAr: [] },
          ],
          parentInterviews: 5,
          followUps: [{ levelCode: '1AS', levelNameAr: 'أولى ثانوي', count: 2, topicsAr: ['عزلة'] }],
          repeaters: { total: 17, girls: 6 },
        },
        evaluation: {
          councils: [{ date: '2026-11-12', titleAr: 'مجلس القسم الأول' }],
          otherActivities: [{ date: '2026-11-15', titleAr: 'يوم مفتوح' }],
        },
      }),
    );

    const interviews = screen.getByRole('table', { name: 'المقابلات مع التلاميذ' });
    expect(rowValues(interviews, 'ثانية ثانوي')).toEqual(['4', 'قلق الامتحان، تأخر دراسي', '', '']);
    expect(rowValues(interviews, 'غير محدد')[0]).toBe('1');
    expect(rowValues(interviews, 'ثالثة ثانوي')[0]).toBe('0');
    expect(rowValues(interviews, 'مج')[0]).toBe('5');

    const followUps = screen.getByRole('table', { name: 'متابعة التلاميذ' });
    expect(rowValues(followUps, 'أولى ثانوي')).toEqual(['2', 'عزلة', '', '']);
    expect(rowValues(followUps, 'مج')[0]).toBe('2');

    const general = screen.getByRole('table', { name: 'المقابلات العامة' });
    expect(rowValues(general, 'أولياء')[0]).toBe('5');
    expect(rowValues(general, 'أساتذة')[0]).toBe('');

    expect(screen.getByText(/عينة التلاميذ المعيدين/).textContent).toMatch(/17/);
    expect(screen.getByText(/مجلس القسم الأول/)).toBeInTheDocument();
    expect(screen.getByText(/يوم مفتوح/)).toBeInTheDocument();
  });

  it('appendix shows the tally', () => {
    renderReport(makeReport());

    expect(screen.getByRole('heading', { name: 'حصيلة النشاطات حسب النوع' })).toBeInTheDocument();
    const row = screen.getByText(JOURNAL_ACTIVITY_AR.INFORMATION_SESSION).closest('tr')!;
    expect(within(row).getByText('7')).toBeInTheDocument();
  });
});
