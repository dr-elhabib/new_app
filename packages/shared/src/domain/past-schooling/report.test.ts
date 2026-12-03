import { describe, expect, it } from 'vitest';
import { SchoolType } from '../enums';
import { buildPastSchoolingReport } from './report';

const subjectNamesAr = {
  MATH: 'رياضيات',
  ARAB: 'لغة عربية',
  FREN: 'لغة فرنسية',
};

describe('buildPastSchoolingReport', () => {
  it('adapts to MIDDLE school by omitting stream tables and computing all 10 metrics', () => {
    const report = buildPastSchoolingReport({
      schoolType: SchoolType.MIDDLE,
      computedAt: '2026-10-01T08:00:00.000Z',
      subjectNamesAr,
      classes: [
        { id: 1, code: '1AM1', level: '1AM', levelNameAr: 'السنة الأولى متوسط', levelOrder: 1, stream: null, streamNameAr: null },
        { id: 2, code: '2AM1', level: '2AM', levelNameAr: 'السنة الثانية متوسط', levelOrder: 2, stream: null, streamNameAr: null },
      ],
      students: [
        { id: 1, nameAr: 'أحمد', classId: 1, marks: { MATH: 16, ARAB: 14, FREN: 12 } },
        { id: 2, nameAr: 'سارة', classId: 1, marks: { MATH: 4, ARAB: 8, FREN: 6 } },
        { id: 3, nameAr: 'كريم', classId: 2, marks: { MATH: 11, ARAB: 12, FREN: 10 } },
        { id: 4, nameAr: 'ليلى', classId: 2, marks: {} },
      ],
      result: {
        findings: [],
        byDiagnosis: [],
        proposedGroups: [],
        noData: { studentIds: [4] },
      },
    });

    expect(report.schoolType).toBe(SchoolType.MIDDLE);
    expect(report.streamSummaryTable).toBeNull();
    expect(report.streamTables).toEqual([]);
    expect(report.summary.totalStudents).toBe(4);
    expect(report.summary.withDataCount).toBe(3);
    expect(report.summary.noDataCount).toBe(1);
    expect(report.noDataStudents).toEqual([{ id: 4, nameAr: 'ليلى', classCode: '2AM1' }]);

    const mathCol = report.establishmentTable.columns.find((c) => c.code === 'MATH');
    expect(mathCol).toBeDefined();
    expect(mathCol!.count).toBe(3);
    expect(mathCol!.max).toBe(16);
    expect(mathCol!.min).toBe(4);
    expect(mathCol!.above10Count).toBe(2);
    expect(mathCol!.below10Count).toBe(1);
    expect(mathCol!.b0_5Count).toBe(1);
    expect(mathCol!.b10_15Count).toBe(1);
    expect(mathCol!.b15_20Count).toBe(1);
    expect(mathCol!.stdDev).toBeGreaterThan(0);

    expect(report.levelTables).toHaveLength(2);
    expect(report.classTables).toHaveLength(2);
    expect(report.subjectDetails).toHaveLength(3);
    expect(report.recommendations.length).toBeGreaterThan(0);
  });

  it('adapts to SECONDARY school by including stream summary and per-stream breakdown tables', () => {
    const report = buildPastSchoolingReport({
      schoolType: SchoolType.SECONDARY,
      computedAt: '2026-10-01T08:00:00.000Z',
      subjectNamesAr,
      classes: [
        { id: 10, code: '2AS-SE1', level: '2AS', levelNameAr: 'السنة الثانية ثانوي', levelOrder: 2, stream: 'SE', streamNameAr: 'علوم تجريبية' },
        { id: 11, code: '2AS-LP1', level: '2AS', levelNameAr: 'السنة الثانية ثانوي', levelOrder: 2, stream: 'LP', streamNameAr: 'آداب وفلسفة' },
      ],
      students: [
        { id: 1, nameAr: 'يوسف', classId: 10, marks: { MATH: 15, ARAB: 13 } },
        { id: 2, nameAr: 'مريم', classId: 11, marks: { MATH: 7, ARAB: 16 } },
      ],
      result: null,
    });

    expect(report.schoolType).toBe(SchoolType.SECONDARY);
    expect(report.streamSummaryTable).not.toBeNull();
    expect(report.streamSummaryTable!.columns.map((c) => c.labelAr)).toEqual(['علوم تجريبية', 'آداب وفلسفة']);
    expect(report.streamTables).toHaveLength(2);
  });
});
