import {
  ErrorCode,
  Level,
  SchoolType,
  TaskStatus,
  type JournalReport,
  type OfficialReportView,
  type PrintHeader,
  type DocumentEdits,
  type RichText,
} from '@oriachad/shared';
import { describe, expect, it } from 'vitest';
import { applyOverrides, buildDefaults, SECTION_IDS } from './report-template-input';

const HEADER: PrintHeader = {
  wilaya: 'الجزائر وسط',
  establishmentName: 'ثانوية الأمير عبد القادر',
  schoolYearLabel: '2026/2027',
  documentTitle: 'التقرير الشهري لنشاطات مستشاري التوجيه',
};

const TALLY: JournalReport = {
  kind: 'monthly',
  period: { label: '2026-11', from: '2026-11-01', to: '2026-11-30' },
  rows: [
    { activityType: 'INTERVIEW', count: 12, beneficiaries: 12, minutes: 330 },
    { activityType: 'INFORMATION_SESSION', count: 3, beneficiaries: 95, minutes: 160 },
  ],
  entries: [],
};

function makeSecondaryView(): OfficialReportView {
  return {
    kind: 'monthly',
    period: { label: '2026-11', from: '2026-11-01', to: '2026-11-30' },
    schoolType: SchoolType.SECONDARY,
    adviserName: 'أحمد بن علي',
    sector: {
      levels: [
        {
          levelCode: Level.AS1,
          levelNameAr: 'أولى ثانوي',
          groups: [
            {
              streamCode: 'ST',
              streamNameAr: 'ج م ع وتك',
              girls: 120,
              boys: 100,
              total: 220,
              repeatGirls: 5,
              repeatBoys: 7,
              repeatTotal: 12,
            },
          ],
        },
      ],
    },
    information: {
      students: [
        {
          programItemId: 42,
          titleAr: 'التوجيه نحو الشعب',
          plannedStart: '2026-11-10',
          plannedEnd: '2026-11-10',
          status: TaskStatus.DONE,
          progressPct: 100,
          classCount: 6,
          audienceAr: 'أولى ثانوي',
          feedback: 'تفاعل جيد',
        },
      ],
      sessions: [{ date: '2026-11-12', titleAr: 'جلسة إعلامية', audienceAr: 'ثانية ثانوي' }],
    },
    guidance: [
      {
        programItemId: 55,
        titleAr: 'مقابلات التوجيه',
        plannedStart: '2026-11-15',
        plannedEnd: '2026-11-16',
        status: TaskStatus.IN_PROGRESS,
        progressPct: 50,
        classCount: 2,
        audienceAr: 'ثالثة ثانوي',
        feedback: null,
      },
    ],
    care: {
      studentInterviews: [{ levelCode: Level.AS1, levelNameAr: 'أولى ثانوي', count: 14, topicsAr: ['التأقلم'] }],
      parentInterviews: 4,
      followUps: [{ levelCode: Level.AS2, levelNameAr: 'ثانية ثانوي', count: 3, topicsAr: ['الغيابات'] }],
      repeaters: { total: 12, girls: 5 },
    },
    evaluation: {
      councils: [{ date: '2026-11-20', titleAr: 'مجلس التعليم' }],
      otherActivities: [{ date: '2026-11-25', titleAr: 'لقاء تنسيقي' }],
    },
  };
}

const plain = (text: string): RichText => [{ kind: 'p', runs: [{ text }] }];
const EMPTY_EDITS: DocumentEdits = { overrides: {}, hidden: [] };

describe('report-template-input', () => {
  it('builds defaults with title.main, sector cells, and Western-digit numbers', () => {
    const defaults = buildDefaults(makeSecondaryView(), TALLY, HEADER, 'monthly', '2026-11-30');
    expect(defaults.values['title.main']).toEqual(plain('تقرير نشاطات لشهر "نوفمبر 2026"'));
    expect(defaults.values['cover.establishment']).toEqual(plain('ثانوية الأمير عبد القادر'));
    expect(defaults.values['sector.1as.st.girls']).toEqual(plain('120'));
    expect(defaults.values['sector.1as.st.repeat-total']).toEqual(plain('12'));
    expect(defaults.values['sector.total.total']).toEqual(plain('220'));
    expect(defaults.values['activity.42.progress']).toEqual(plain('100%'));
    expect(defaults.caps['sector.1as.st.girls']).toBe('inline');
    expect(defaults.caps['free.comment']).toBe('block');
    expect(SECTION_IDS).toContain('cover');
    expect(SECTION_IDS).toContain('signatures');
    expect(SECTION_IDS).toContain('tally');
  });

  it('builds the tally appendix: one row per activity type, hours with one decimal, and a total', () => {
    const defaults = buildDefaults(makeSecondaryView(), TALLY, HEADER, 'monthly', '2026-11-30');
    const text = (row: readonly string[]) => row.map((id) => defaults.values[id]?.[0]?.runs[0]?.text);
    expect(defaults.values['tally.heading']).toEqual(plain('حصيلة النشاطات حسب النوع'));
    expect(defaults.rows.tally.map(text)).toEqual([
      ['مقابلة فردية', '12', '12', '5.5'],
      ['حصة إعلامية', '3', '95', '2.7'],
    ]);
    expect(text(defaults.rows.tallyTotal)).toEqual(['المجموع', '15', '107', '8.2']);
    expect(defaults.caps['tally.interview.count']).toBe('inline');
  });

  it('ignores unknown override ids', () => {
    const defaults = buildDefaults(makeSecondaryView(), TALLY, HEADER, 'monthly', '2026-11-30');
    const input = applyOverrides(defaults, {
      overrides: { 'nonexistent.field.id': plain('ignored') },
      hidden: [],
    });
    expect(input.values['nonexistent.field.id']).toBeUndefined();
  });

  it('replaces default value when override id exists', () => {
    const defaults = buildDefaults(makeSecondaryView(), TALLY, HEADER, 'monthly', '2026-11-30');
    const custom = plain('عنوان مخصص');
    const input = applyOverrides(defaults, {
      overrides: { 'title.main': custom },
      hidden: [],
    });
    expect(input.values['title.main']).toEqual(custom);
  });

  it('throws VALIDATION when block content is sent for an inline field', () => {
    const defaults = buildDefaults(makeSecondaryView(), TALLY, HEADER, 'monthly', '2026-11-30');
    expect(() =>
      applyOverrides(defaults, {
        overrides: {
          'title.main': [{ kind: 'li', runs: [{ text: 'عنصر قائمة' }] }],
        },
        hidden: [],
      }),
    ).toThrowError(expect.objectContaining({ code: ErrorCode.VALIDATION }));

    expect(() =>
      applyOverrides(defaults, {
        overrides: {
          'sector.1as.st.girls': [
            { kind: 'p', runs: [{ text: '120' }] },
            { kind: 'p', runs: [{ text: '121' }] },
          ],
        },
        hidden: [],
      }),
    ).toThrowError(expect.objectContaining({ code: ErrorCode.VALIDATION }));
  });

  it('passes hidden sections through', () => {
    const defaults = buildDefaults(makeSecondaryView(), TALLY, HEADER, 'monthly', '2026-11-30');
    const input = applyOverrides(defaults, { ...EMPTY_EDITS, hidden: ['cover', 'signatures'] });
    expect(input.hidden).toEqual(['cover', 'signatures']);
  });

  it('builds 1am..4am rows for middle school', () => {
    const view: OfficialReportView = {
      ...makeSecondaryView(),
      schoolType: SchoolType.MIDDLE,
      sector: {
        levels: [
          {
            levelCode: Level.AM1,
            levelNameAr: 'أولى متوسط',
            groups: [
              {
                streamCode: null,
                streamNameAr: null,
                girls: 80,
                boys: 75,
                total: 155,
                repeatGirls: 2,
                repeatBoys: 3,
                repeatTotal: 5,
              },
            ],
          },
        ],
      },
    };
    const defaults = buildDefaults(view, TALLY, HEADER, 'term', '2026-11-30');
    expect(defaults.rows.sectorByStream).toBe(false);
    expect(defaults.rows.sector.map((r) => r.levelCode)).toEqual(['1AM', '2AM', '3AM', '4AM']);
    expect(defaults.values['sector.1am.all.total']).toEqual(plain('155'));
    expect(defaults.values['sector.4am.all.total']).toEqual(plain('0'));
  });
});
