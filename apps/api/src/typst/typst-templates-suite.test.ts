import {
  buildPastSchoolingReport,
  buildTermAnalysisReport,
  type GeneralStatisticsView,
  GRADE_BANDS,
  type ProfessorStatListView,
  type ProfessorsMainStatsView,
  SchoolType,
  type StudentStatListView,
  type StudentsMainStatsView,
  type TermAnalysisResult,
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
      streamNameAr: 'ج م ع وتك',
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

const pastSchoolingMiddle = buildPastSchoolingReport({
  schoolType: SchoolType.MIDDLE,
  computedAt: '2026-10-01T08:00:00.000Z',
  subjectNamesAr: { MATH: 'رياضيات', ARAB: 'لغة عربية' },
  classes: [
    { id: 1, code: '1AM1', level: '1AM', levelNameAr: 'السنة الأولى متوسط', levelOrder: 1, stream: null, streamNameAr: null },
  ],
  students: [
    { id: 1, nameAr: 'أحمد أمين', classId: 1, marks: { MATH: 14, ARAB: 12 } },
    { id: 2, nameAr: 'سارة علي', classId: 1, marks: { MATH: 7, ARAB: 9 } },
  ],
  result: null,
});

const pastSchoolingSecondary = buildPastSchoolingReport({
  schoolType: SchoolType.SECONDARY,
  computedAt: '2026-10-01T08:00:00.000Z',
  subjectNamesAr: { MATH: 'رياضيات', ARAB: 'لغة عربية' },
  classes: [
    { id: 2, code: '2AS-SE1', level: '2AS', levelNameAr: 'السنة الثانية ثانوي', levelOrder: 2, stream: 'SE', streamNameAr: 'علوم تجريبية' },
  ],
  students: [
    { id: 3, nameAr: 'يوسف كريم', classId: 2, marks: { MATH: 16, ARAB: 13 } },
  ],
  result: {
    findings: [
      {
        target: { kind: 'CLASS', id: 2, labelAr: '2AS-SE1' },
        ruleId: 1,
        diagnosis: {
          id: 10,
          version: 1,
          titleAr: 'تفوق دراسي',
          categoryAr: 'تحصيل',
          supports: [],
          supportStudents: [{ id: 1, nameAr: 'تكريم المتفوقين', url: null, fileName: null, fileType: null, description: null, sec1Title: null, sec1Desc: null, sec2Title: null, sec2Desc: null, notice: null }],
          supportCounselors: [],
          requiredProcedures: [{ id: 2, nameAr: 'متابعة فصلية' }],
          directionSheds: [{ id: 3, nameAr: 'توجيه نحو الشعب العلمية' }],
        },
        values: [],
        whyAr: 'الرياضيات 16.00 ✓',
      },
    ],
    byDiagnosis: [
      {
        diagnosis: {
          id: 10,
          version: 1,
          titleAr: 'تفوق دراسي',
          categoryAr: 'تحصيل',
          supports: [],
          supportStudents: [{ id: 1, nameAr: 'تكريم المتفوقين', url: null, fileName: null, fileType: null, description: null, sec1Title: null, sec1Desc: null, sec2Title: null, sec2Desc: null, notice: null }],
          supportCounselors: [],
          requiredProcedures: [{ id: 2, nameAr: 'متابعة فصلية' }],
          directionSheds: [{ id: 3, nameAr: 'توجيه نحو الشعب العلمية' }],
        },
        students: [{ studentId: 3, nameAr: 'يوسف كريم', whyAr: ['الرياضيات 16.00 ✓'] }],
        others: [
          {
            target: { kind: 'CLASS', id: 2, labelAr: '2AS-SE1' },
            ruleId: 1,
            diagnosis: {
              id: 10,
              version: 1,
              titleAr: 'تفوق دراسي',
              categoryAr: 'تحصيل',
              supports: [],
              supportStudents: [],
              supportCounselors: [],
              requiredProcedures: [],
              directionSheds: [],
            },
            values: [],
            whyAr: 'الرياضيات 16.00 ✓',
          },
        ],
      },
    ],
    proposedGroups: [{ ruleId: 1, nameAr: 'فوج المتفوقين', diagnosisId: 10, studentIds: [3] }],
    noData: { studentIds: [] },
  },
});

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
    { template: 'past-schooling-report', input: studioInput(pastSchoolingMiddle) },
    {
      template: 'term-analysis-report',
      input: studioInput(
        buildTermAnalysisReport({
          term: 'T1',
          computedAt: '2026-12-01T10:00:00.000Z',
          savedAt: '2026-12-01T10:00:00.000Z',
          result: {
            term: 'T1',
            establishment: {
              headcount: 30,
              withAverage: 30,
              average: 12.4,
              highest: 17.5,
              lowest: 7.2,
              passCount: 22,
              passRate: 73.3,
              below10Count: 8,
              repeaters: 2,
              bands: Object.fromEntries(GRADE_BANDS.map((b) => [b.key, { count: 0, pct: 0 }])) as TermAnalysisResult['establishment']['bands'],
              previousAverage: null,
              progress: null,
              byGender: {
                M: {
                  headcount: 15,
                  withAverage: 15,
                  average: 12.1,
                  highest: 17.0,
                  lowest: 7.2,
                  passCount: 11,
                  passRate: 73.3,
                  below10Count: 4,
                  repeaters: 1,
                  bands: Object.fromEntries(GRADE_BANDS.map((b) => [b.key, { count: 0, pct: 0 }])) as TermAnalysisResult['establishment']['bands'],
                  previousAverage: null,
                  progress: null,
                },
                F: {
                  headcount: 15,
                  withAverage: 15,
                  average: 12.7,
                  highest: 17.5,
                  lowest: 8.0,
                  passCount: 11,
                  passRate: 73.3,
                  below10Count: 4,
                  repeaters: 1,
                  bands: Object.fromEntries(GRADE_BANDS.map((b) => [b.key, { count: 0, pct: 0 }])) as TermAnalysisResult['establishment']['bands'],
                  previousAverage: null,
                  progress: null,
                },
              },
            },
            levels: [
              {
                levelCode: '2AS',
                headcount: 30,
                withAverage: 30,
                average: 12.4,
                highest: 17.5,
                lowest: 7.2,
                passCount: 22,
                passRate: 73.3,
                below10Count: 8,
                repeaters: 2,
                bands: Object.fromEntries(GRADE_BANDS.map((b) => [b.key, { count: 0, pct: 0 }])) as TermAnalysisResult['establishment']['bands'],
                previousAverage: null,
                progress: null,
              },
            ],
            streams: [
              {
                levelCode: '2AS',
                streamCode: 'SE',
                rankInLevel: 1,
                headcount: 30,
                withAverage: 30,
                average: 12.4,
                highest: 17.5,
                lowest: 7.2,
                passCount: 22,
                passRate: 73.3,
                below10Count: 8,
                repeaters: 2,
                bands: Object.fromEntries(GRADE_BANDS.map((b) => [b.key, { count: 0, pct: 0 }])) as TermAnalysisResult['establishment']['bands'],
                previousAverage: null,
                progress: null,
              },
            ],
            classes: [
              {
                classId: 1,
                code: '2AS-SE1',
                levelCode: '2AS',
                streamCode: 'SE',
                rankInLevel: 1,
                headcount: 30,
                withAverage: 30,
                average: 12.4,
                highest: 17.5,
                lowest: 7.2,
                passCount: 22,
                passRate: 73.3,
                below10Count: 8,
                repeaters: 2,
                bands: Object.fromEntries(GRADE_BANDS.map((b) => [b.key, { count: 0, pct: 0 }])) as TermAnalysisResult['establishment']['bands'],
                previousAverage: null,
                progress: null,
              },
            ],
            subjects: [
              {
                subjectCode: 'MATH',
                nameAr: 'رياضيات',
                levelCode: '2AS',
                count: 30,
                mean: 12.1,
                passRate: 70,
                bands: Object.fromEntries(GRADE_BANDS.map((b) => [b.key, { count: 0, pct: 0 }])) as TermAnalysisResult['establishment']['bands'],
                rankInLevel: 1,
                previousMean: null,
                progress: null,
              },
            ],
            students: [],
            progress: null,
            mismatches: [],
            excluded: { noAverage: [], incompleteAverage: [] },
            findings: [],
            byDiagnosis: [
              {
                diagnosis: {
                  id: 10,
                  version: 1,
                  titleAr: 'تفوق دراسي',
                  categoryAr: 'تحصيل',
                  supports: [],
                  supportStudents: [],
                  supportCounselors: [],
                  requiredProcedures: [],
                  directionSheds: [],
                },
                students: [{ studentId: 1, nameAr: 'أحمد أمين', whyAr: ['معدل الفصل 16.00 ✓'] }],
                others: [],
              },
            ],
            proposedGroups: [{ ruleId: 1, nameAr: 'فوج التفوق', diagnosisId: 10, studentIds: [1] }],
          },
          yearOverYear: {
            previousYearLabel: '2025/2026',
            savedAt: '2025-12-15T10:00:00.000Z',
            establishment: {
              currentAverage: 12.4,
              previousAverage: 11.8,
              averageDelta: 0.6,
              currentPassRate: 73.3,
              previousPassRate: 68.0,
              passRateDelta: 5.3,
            },
            levels: [
              {
                levelCode: '2AS',
                currentAverage: 12.4,
                previousAverage: 11.8,
                averageDelta: 0.6,
                currentPassRate: 73.3,
                previousPassRate: 68.0,
                passRateDelta: 5.3,
              },
            ],
          },
        }),
      ),
    },
    {
      template: 'interview-detail',
      input: studioInput({
        number: 1,
        formattedNumber: '2026/2027-001',
        kind: 'INDIVIDUAL',
        student: { id: 1, fullName: 'يوسف كريم', classCode: '2AS2' },
        conductedAt: '2026-10-12T10:00:00.000Z',
        diagnosisSnapshot: { id: 1, titleAr: 'صعوبة استيعاب الرياضيات', categoryAr: '' },
        notes: 'ملاحظات الجلسة',
        outcome: 'CONTINUE',
        nextStep: 'متابعة أسبوعية',
        attendance: [{ studentId: 1, fullName: 'يوسف كريم', present: true }],
      }),
    },
    {
      template: 'follow-up-detail',
      input: studioInput({
        id: 1,
        number: 1,
        kind: 'INDIVIDUAL',
        studentName: 'يوسف كريم',
        titleAr: 'متابعة تحصيل دراسي',
        diagnosisTitle: 'صعوبة استيعاب الرياضيات',
        description: 'تدني في علامات الفروض',
        status: 'OPEN',
        openedOn: '2026-10-05',
        lastActivityOn: '2026-10-12',
      }),
    },
    {
      template: 'group-detail',
      input: studioInput({
        id: 1,
        nameAr: 'فوج الدعم في الرياضيات',
        descriptionAr: 'تلاميذ السنة الثانية ثانوي',
        members: [{ studentId: 1, fullName: 'يوسف كريم', classCode: '2AS2' }],
      }),
    },
    {
      template: 'analysis-card',
      input: studioInput({
        computedAt: '2026-10-12T10:00:00.000Z',
        dataset: {
          establishment: {
            totalStudents: 540,
            classesCount: 18,
            generalAverage: 12.45,
            passRate: 74.2,
          },
          levels: [{ level: '2AS', label: 'ثانية ثانوي', studentCount: 180, average: 12.1, passRate: 72.0 }],
          classes: [{ classCode: '2AS2', studentCount: 32, average: 12.4, passRate: 75.0 }],
          subjects: [{ code: 'MATH', label: 'الرياضيات', average: 11.8, passRate: 68.5 }],
        },
      }),
    },
    {
      template: 'organization-minutes',
      input: studioInput({
        minutes: {
          meta: {
            wilayaAr: 'الجزائر',
            establishmentNameAr: 'متوسطة الأمل',
            nextSchoolYearLabel: '2027/2028',
            station: 'T1',
            savedAt: '2026-12-09T20:00:00Z',
            adviserNameAr: 'أحمد',
          },
          stationLabelAr: 'الفصل الأول',
          rows: [],
          diagnosesByLevel: [],
          overrides: [],
        },
      }),
    },
    {
      template: 'organization-group-request',
      input: studioInput({
        request: {
          meta: {
            wilayaAr: 'الجزائر',
            establishmentNameAr: 'متوسطة الأمل',
            nextSchoolYearLabel: '2027/2028',
            station: 'T1',
            savedAt: '2026-12-09T20:00:00Z',
            adviserNameAr: 'أحمد',
          },
          subject: 'طلب فتح أفواج تربوية إضافية',
          openingParagraphAr: 'فقرة تمهيدية',
          rows: [],
          totals: { rooms: 10, neededRooms: 11, roomShortfall: 1 },
          noteAr: '',
        },
      }),
    },
  ];

  it('compiles past-schooling-report.typ for SECONDARY school with streams', async () => {
    const out = await renderer.compile({
      key: 'suite-past-schooling-secondary',
      template: 'past-schooling-report.typ',
      data: studioInput(pastSchoolingSecondary),
      pdf: false,
    });
    expect(out.pages.length).toBeGreaterThanOrEqual(1);
    expect((out.sections ?? []).some((s) => s.id === 'scopes-section')).toBe(true);
  });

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
