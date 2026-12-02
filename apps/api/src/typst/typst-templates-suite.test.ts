import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TypstRenderer } from './typst-renderer';

const HEADER = {
  wilaya: 'مديرية التربية لولاية الوادي',
  establishment: 'ثانوية الإدريسي',
  schoolYear: '2026/2027',
  adviserName: 'أ. كحلة محمد الحبيب',
};

const EMPTY_EDITS = { overrides: {}, hidden: [] };

describe('generic document Typst templates', () => {
  let renderer: TypstRenderer;

  beforeAll(() => {
    renderer = new TypstRenderer();
  });

  afterAll(async () => {
    await renderer.onModuleDestroy();
  });

  const cases: Array<{ template: string; data: Record<string, unknown> }> = [
    {
      template: 'journal-daily',
      data: {
        header: HEADER,
        kind: 'daily',
        period: { label: '2026-12-02', from: '2026-12-02', to: '2026-12-02' },
        rows: [{ activityType: 'INTERVIEW', count: 2, beneficiaries: 2, minutes: 45 }],
        entries: [
          {
            activityType: 'INTERVIEW',
            titleAr: 'مقابلة إرشادية',
            audience: '1AS1',
            beneficiaries: 1,
            durationMinutes: 25,
            notes: 'متابعة',
          },
        ],
      },
    },
    {
      template: 'program-year',
      data: {
        header: HEADER,
        items: [{ titleAr: 'حملة إعلامية', plannedStart: '2026-10-01', plannedEnd: '2026-10-15', status: 'DONE' }],
      },
    },
    {
      template: 'program-week',
      data: {
        header: HEADER,
        week: 3,
        dates: ['2026-10-04', '2026-10-05', '2026-10-06', '2026-10-07', '2026-10-08'],
        slots: [{ day: 0, period: 1, titleAr: 'مقابلة فردية' }],
      },
    },
    {
      template: 'task-report',
      data: {
        header: HEADER,
        titleAr: 'لقاء مع أولياء الأمور',
        plannedStart: '2026-11-01',
        plannedEnd: '2026-11-10',
        progress: { done: 1, total: 2 },
        steps: [{ position: 1, titleAr: 'إرسال الدعوات', done: true, doneOn: '2026-11-02' }],
        feedback: 'تم بنجاح',
      },
    },
    {
      template: 'cards-index',
      data: {
        header: HEADER,
        items: [{ titleAr: 'بطاقة التوجيه المدرسي', category: 'التوجيه', stepsCount: 4 }],
      },
    },
    {
      template: 'card-detail',
      data: {
        header: HEADER,
        titleAr: 'بطاقة التوجيه المدرسي',
        category: 'التوجيه',
        materielToots: 'مطويات، جهاز عرض',
        audiences: [{ nameAr: 'السنة الأولى ثانوي' }],
        objectives: [{ titleAr: 'توعية التلاميذ بالشعب' }],
        steps: [{ position: 1, titleAr: 'التحضير', target: 'قائمة الأقسام' }],
      },
    },
    {
      template: 'interviews-report',
      data: {
        header: HEADER,
        items: [
          {
            formattedNumber: '01/2026',
            kind: 'INDIVIDUAL',
            student: { fullName: 'أحمد بن علي' },
            conductedAt: '2026-11-05',
            status: 'DONE',
          },
        ],
      },
    },
    {
      template: 'follow-ups-report',
      data: {
        header: HEADER,
        items: [
          {
            number: 1,
            studentName: 'سارة محمد',
            titleAr: 'متابعة بيداغوجية',
            openedOn: '2026-10-12',
            status: 'OPEN',
          },
        ],
      },
    },
    {
      template: 'stats-general',
      data: {
        header: HEADER,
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
      },
    },
    {
      template: 'stats-students-mains',
      data: {
        header: HEADER,
        rows: [
          {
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
      },
    },
    {
      template: 'stats-students-list',
      data: {
        header: HEADER,
        docTitle: 'التلاميذ ذوو الأمراض المزمنة',
        detailHeader: 'الحالة الصحية',
        items: [
          {
            fullName: 'يوسف كريم',
            sex: 'M',
            birthDate: '2010-03-14',
            classCode: '2AS2',
            detailAr: 'الربو',
          },
        ],
      },
    },
    {
      template: 'stats-professors-mains',
      data: {
        header: HEADER,
        items: [
          {
            fullName: 'أ. نبيل خالدي',
            subjectNameAr: 'الرياضيات',
            classesCount: 4,
            isCoordinator: true,
          },
        ],
      },
    },
    {
      template: 'stats-professors-list',
      data: {
        header: HEADER,
        docTitle: 'قائمة الأساتذة المنسقين',
        detailHeader: 'الصفة',
        items: [
          {
            fullName: 'أ. نبيل خالدي',
            subjectNameAr: 'الرياضيات',
            detailAr: 'منسق المادة',
          },
        ],
      },
    },
  ];

  it.each(cases)('compiles $template.typ to SVG with fields and sections', async ({ template, data }) => {
    const out = await renderer.compile({
      key: `suite-${template}`,
      template: `${template}.typ`,
      data: { data, edits: EMPTY_EDITS },
      pdf: false,
    });
    expect(out.pages.length).toBeGreaterThanOrEqual(1);
    expect(out.fields.some((f) => f.id === 'doc.title')).toBe(true);
    expect((out.sections ?? []).length).toBeGreaterThanOrEqual(1);
  });
});
