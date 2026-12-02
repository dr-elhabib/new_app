import type {
  GeneralStatisticsView,
  ProfessorStatListView,
  ProfessorsMainStatsView,
  StudentStatListView,
  StudentsMainStatsView,
} from '@oriachad/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  WEEK_STUDIO_EXTRA,
  cardDetail,
  cardRow,
  followUpsPage,
  interviewsPage,
  journalDaily,
  programItem,
  studioInput,
  taskView,
  weekView,
} from '../../test/support/studio-fixtures';
import { TypstRenderer } from './typst-renderer';

const generalStats: GeneralStatisticsView = {
  classesCount: 18,
  activeStudentsCount: 540,
  maleStudentsCount: 250,
  femaleStudentsCount: 290,
  transferredStudentsCount: 4,
  removedStudentsCount: 2,
  professorsCount: 38,
  coordinatorsCount: 9,
  interviewsCount: 24,
  openFollowUpsCount: 6,
  closedFollowUpsCount: 5,
};

const studentsMains: StudentsMainStatsView = {
  rows: [
    {
      classId: 1,
      classCode: '1AS1',
      levelNameAr: 'أولى ثانوي',
      specialtyNameAr: 'ج م ع وتك',
      female: 18,
      male: 14,
      total: 32,
      repeaters: 2,
    },
  ],
  totals: { female: 18, male: 14, total: 32, repeaters: 2 },
};

const studentsList: StudentStatListView = {
  total: 1,
  items: [
    {
      id: 1,
      fullName: 'يوسف كريم',
      sex: 'M',
      birthDate: '2010-03-14',
      classCode: '2AS2',
      status: 'ACTIVE',
      detailAr: 'الربو',
    },
  ],
};

const professorsMains: ProfessorsMainStatsView = {
  total: 1,
  items: [
    {
      id: 1,
      fullName: 'أ. نبيل خالدي',
      subjectCode: 'MATH',
      subjectNameAr: 'الرياضيات',
      isCoordinator: true,
      isActive: true,
      classesCount: 4,
      phone: null,
      email: null,
    },
  ],
};

const professorsList: ProfessorStatListView = {
  total: 1,
  items: [
    {
      id: 1,
      fullName: 'أ. نبيل خالدي',
      subjectCode: 'MATH',
      subjectNameAr: 'الرياضيات',
      isCoordinator: true,
      isActive: true,
      detailAr: 'منسق المادة',
    },
  ],
};

describe('generic document Typst templates', () => {
  let renderer: TypstRenderer;

  beforeAll(() => {
    renderer = new TypstRenderer();
  });

  afterAll(async () => {
    await renderer.onModuleDestroy();
  });

  /** Each template with the API response its studio source returns (see studioInput). */
  const cases: Array<{ template: string; input: ReturnType<typeof studioInput> }> = [
    { template: 'journal-daily', input: studioInput(journalDaily()) },
    { template: 'program-year', input: studioInput([programItem()]) },
    { template: 'program-week', input: studioInput(weekView(), WEEK_STUDIO_EXTRA) },
    { template: 'task-report', input: studioInput(taskView()) },
    { template: 'cards-index', input: studioInput([cardRow()]) },
    { template: 'card-detail', input: studioInput(cardDetail()) },
    { template: 'interviews-report', input: studioInput(interviewsPage()) },
    { template: 'follow-ups-report', input: studioInput(followUpsPage()) },
    { template: 'stats-general', input: studioInput(generalStats) },
    { template: 'stats-students-mains', input: studioInput(studentsMains) },
    {
      template: 'stats-students-list',
      input: studioInput(studentsList, { docTitle: 'التلاميذ ذوو الأمراض المزمنة', detailHeader: 'الحالة الصحية' }),
    },
    { template: 'stats-professors-mains', input: studioInput(professorsMains) },
    {
      template: 'stats-professors-list',
      input: studioInput(professorsList, { docTitle: 'قائمة الأساتذة المنسقين', detailHeader: 'الصفة' }),
    },
  ];

  it.each(cases)('compiles $template.typ to SVG with fields and sections', async ({ template, input }) => {
    const out = await renderer.compile({
      key: `suite-${template}`,
      template: `${template}.typ`,
      data: input,
      pdf: false,
    });
    expect(out.pages.length).toBeGreaterThanOrEqual(1);
    expect(out.fields.some((f) => f.id === 'doc.title')).toBe(true);
    expect((out.sections ?? []).length).toBeGreaterThanOrEqual(1);
  });
});
