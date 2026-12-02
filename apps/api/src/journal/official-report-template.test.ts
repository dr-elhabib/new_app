import {
  SchoolType,
  TaskStatus,
  type DocumentEdits,
  type JournalReport,
  type OfficialReportView,
  type PrintHeader,
  type SectorGroupView,
} from '@oriachad/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  expectNotPrinted,
  expectPrinted,
  renderPdfText,
  type PrintedText,
} from '../../test/support/typst-pdf-text';
import { TypstRenderer } from '../typst/typst-renderer';
import { applyOverrides, buildDefaults, type TemplateInput } from './report-template-input';

// Content tests of official-report.typ, compiled by the real Typst compiler. Ported from the
// HTML report's tests (OfficialReport.test.tsx) where they still apply.

const HEADER: PrintHeader = {
  wilaya: 'الوادي',
  establishmentName: 'ثانوية الأمير عبد القادر',
  schoolYearLabel: '2026/2027',
  documentTitle: 'التقرير الشهري لنشاطات مستشاري التوجيه',
};

const EMPTY_EDITS: DocumentEdits = { overrides: {}, hidden: [] };

const TALLY: JournalReport = {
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

function templateInput(report: OfficialReportView, tally: JournalReport = TALLY): TemplateInput {
  return applyOverrides(buildDefaults(report, tally, HEADER, report.kind, '2026-11-30'), EMPTY_EDITS);
}

/** The printed values of a template row: each cell id's plain text. */
function rowText(input: TemplateInput, row: readonly string[]): string[] {
  return row.map((id) => (input.values[id] ?? []).map((b) => b.runs.map((r) => r.text).join('')).join('\n'));
}

describe('official-report.typ prints the official report', () => {
  let renderer: TypstRenderer;

  beforeAll(() => {
    renderer = new TypstRenderer();
  });

  afterAll(async () => {
    await renderer.onModuleDestroy();
  });

  const print = (input: TemplateInput): Promise<PrintedText> => renderPdfText(renderer, 'official-report.typ', input);

  it('secondary sector table shows the official stream columns', async () => {
    const input = templateInput(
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
    const text = await print(input);

    expectPrinted(text, 'الشعبة');
    for (const stream of ['ج م ع وتك', 'ج م آداب', 'علوم تجريبية', 'تقني رياضي']) {
      expectPrinted(text, stream);
    }
    expectPrinted(text, 'غير محدد');
    expectNotPrinted(text, 'لغات أجنبية');
    // 2AS comes before 3AS, and 3AS has no data: its fixed rows print 0.
    const se = input.rows.sector.filter((r) => input.values[r.streamLabelId]?.[0]?.runs[0]?.text === 'علوم تجريبية');
    expect(se.map((r) => r.levelCode)).toEqual(['2AS', '3AS']);
    expect(rowText(input, se[0]!.cells)).toEqual(['2', '1', '3', '0', '0', '0']);
    expect(rowText(input, se[1]!.cells)).toEqual(['0', '0', '0', '0', '0', '0']);
    const unknown = input.rows.sector.find((r) => input.values[r.streamLabelId]?.[0]?.runs[0]?.text === 'غير محدد');
    expect(rowText(input, unknown!.cells)).toEqual(['4', '5', '9', '0', '0', '0']);
  });

  it('secondary sector table appends a foreign-languages group only when the data has it', async () => {
    const input = templateInput(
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
    const text = await print(input);

    expectPrinted(text, 'لغات أجنبية');
    const le = input.rows.sector.find((r) => input.values[r.streamLabelId]?.[0]?.runs[0]?.text === 'لغات أجنبية');
    expect(rowText(input, le!.cells)).toEqual(['6', '2', '8', '0', '0', '0']);
  });

  it('middle layout lists 1AM–4AM without streams, with the BEM exam block', async () => {
    const input = templateInput(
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
    const text = await print(input);

    for (const level of ['أولى متوسط', 'ثانية متوسط', 'ثالثة متوسط', 'رابعة متوسط']) {
      expectPrinted(text, level);
    }
    const second = input.rows.sector.find((r) => r.levelCode === '2AM');
    expect(rowText(input, second!.cells)).toEqual(['10', '12', '22', '1', '2', '3']);
    expectNotPrinted(text, 'الشعبة');
    expectPrinted(text, 'تحليل نتائج شهادة التعليم المتوسط');
    expectNotPrinted(text, 'تحليل نتائج شهادة البكالوريا');
  });

  it('secondary exam block is the bac, for the previous session', async () => {
    const text = await print(templateInput(makeReport()));

    expectPrinted(text, 'تحليل نتائج شهادة البكالوريا');
    expectPrinted(text, 'دورة 2025/2026');
  });

  it('primary has no exam block', async () => {
    const text = await print(templateInput(makeReport({ schoolType: SchoolType.PRIMARY })));

    expectNotPrinted(text, 'تحليل نتائج شهادة البكالوريا');
    expectNotPrinted(text, 'تحليل نتائج شهادة التعليم المتوسط');
  });

  it('empty month renders every section, with blank rows', async () => {
    const input = templateInput(makeReport());
    const text = await print(input);

    for (const heading of [
      'إحصائيات قطاع التدخل',
      'محور الإعلام',
      'محور التوجيه المدرسي',
      'محور التكفل النفسي والمتابعة النفسية',
      'محور التقويم',
    ]) {
      expectPrinted(text, heading);
    }
    for (const rows of [input.rows.infoStudents, input.rows.infoTeachers, input.rows.guidance]) {
      expect(rows).toHaveLength(3);
      expect(rows.flatMap((row) => rowText(input, row)).every((cell) => cell === '')).toBe(true);
    }
    // The sector table still shows its fixed rows, at 0.
    const st = input.rows.sector.find((r) => input.values[r.streamLabelId]?.[0]?.runs[0]?.text === 'ج م ع وتك');
    expect(rowText(input, st!.cells)).toEqual(['0', '0', '0', '0', '0', '0']);
  });

  it('monthly sub-header and signatures carry the adviser, the month and the wilaya', async () => {
    const text = await print(templateInput(makeReport()));

    expectPrinted(text, 'مستشار(ة) التوجيه: سعاد بن علي');
    expectPrinted(text, 'تقرير نشاطات لشهر "نوفمبر 2026"');
    expectPrinted(text, 'الوادي في:');
  });

  it('term sub-header names the term without «لشهر»', async () => {
    const text = await print(
      templateInput(makeReport({ kind: 'term', period: { label: 'T1', from: '2026-09-07', to: '2026-12-17' } })),
    );

    expectPrinted(text, 'تقرير نشاطات الفصل الأول');
    expectNotPrinted(text, 'لشهر');
  });

  it('information activities and journal sessions fill the students table', async () => {
    const input = templateInput(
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
          sessions: [{ date: '2026-11-18', titleAr: 'حصة الجامعة', audienceAr: 'تلاميذ 3 ثانوي' }],
        },
      }),
    );
    const text = await print(input);

    expectPrinted(text, 'التعريف بالشعب');
    expectPrinted(text, 'تفاعل جيد');
    expectPrinted(text, 'حصة الجامعة');
    expect(input.rows.infoStudents).toHaveLength(2);
    expect(rowText(input, input.rows.infoStudents[1]!)[5]).toBe('حصة الجامعة');
  });

  it('care and evaluation data are printed', async () => {
    const text = await print(
      templateInput(
        makeReport({
          care: {
            studentInterviews: [
              { levelCode: '2AS', levelNameAr: 'ثانية ثانوي', count: 4, topicsAr: ['قلق الامتحان', 'تأخر دراسي'] },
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
      ),
    );

    expectPrinted(text, 'قلق الامتحان، تأخر دراسي');
    expectPrinted(text, 'عزلة');
    expectPrinted(text, 'عينة التلاميذ المعيدين: العدد 17، منهم إناث 6');
    expectPrinted(text, 'مجلس القسم الأول');
    expectPrinted(text, 'يوم مفتوح');
  });

  it('appendix shows the journal tally by activity type', async () => {
    const input = templateInput(makeReport());
    const text = await print(input);

    expectPrinted(text, 'حصيلة النشاطات حسب النوع');
    expectPrinted(text, 'نوع النشاط');
    expectPrinted(text, 'الساعات');
    expect(rowText(input, input.rows.tally[0]!)).toEqual(['حصة إعلامية', '7', '120', '5.0']);
    expect(rowText(input, input.rows.tallyTotal)).toEqual(['المجموع', '7', '120', '5.0']);
    // pdftotext reads tables column by column, so the cells are checked one by one.
    for (const cell of ['حصة إعلامية', '120', '5.0']) expectPrinted(text, cell);
    const fields = (await renderer.compile({ key: 'tally-fields', template: 'official-report.typ', data: input, pdf: false }))
      .fields.map((f) => f.id);
    expect(fields).toEqual(expect.arrayContaining([...input.rows.tally[0]!, ...input.rows.tallyTotal]));
  });

  it('the tally appendix can be hidden like any section', async () => {
    const defaults = buildDefaults(makeReport(), TALLY, HEADER, 'monthly', '2026-11-30');
    const text = await print(applyOverrides(defaults, { ...EMPTY_EDITS, hidden: ['tally'] }));

    expectNotPrinted(text, 'حصيلة النشاطات حسب النوع');
  });
});
