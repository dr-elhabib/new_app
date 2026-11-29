import { describe, expect, it } from 'vitest';
import type { CardComputeInput, CaseworkSummaryPartData } from '../../schemas/analysis-cards';
import { calculateAnalysisCards } from './calculate';

const baseInput: CardComputeInput = {
  subjectNamesAr: { MATH: 'الرياضيات' },
  classes: [
    {
      id: 10,
      label: '1 ج م ع 1',
      levelId: 1,
      levelLabel: 'الأولى ثانوي',
      specialtyId: 100,
      specialtyLabel: 'جذع مشترك علوم',
      isSecondary: true,
    },
  ],
  students: [
    {
      id: 1,
      nameAr: 'أحمد',
      classId: 10,
      marksByTerm: { T1: { MATH: 14 }, T2: {}, T3: {} },
    },
    {
      id: 2,
      nameAr: 'سارة',
      classId: 10,
      marksByTerm: { T1: { MATH: 16 }, T2: {}, T3: {} },
    },
  ],
  findings: [],
  interviews: [
    { id: 1, status: 'DONE', studentIds: [1] },
    { id: 2, status: 'SCHEDULED', studentIds: [1, 2] },
  ],
  followUps: [{ id: 10, status: 'OPEN', studentIds: [2] }],
};

describe('caseworkSummaryPart', () => {
  it('places CASEWORK_SUMMARY first on all 6 card scopes and deduplicates group items per class', () => {
    const dataset = calculateAnalysisCards(baseInput, '2026-01-01T00:00:00.000Z');

    expect(dataset.students[1]?.parts[0]?.key).toBe('CASEWORK_SUMMARY');
    expect(dataset.classes[10]?.parts[0]?.key).toBe('CASEWORK_SUMMARY');
    expect(dataset.levels[1]?.parts[0]?.key).toBe('CASEWORK_SUMMARY');
    expect(dataset.specialties[100]?.parts[0]?.key).toBe('CASEWORK_SUMMARY');
    expect(dataset.subjects.MATH?.parts[0]?.key).toBe('CASEWORK_SUMMARY');
    expect(dataset.establishment.parts[0]?.key).toBe('CASEWORK_SUMMARY');

    const student1 = dataset.students[1]?.parts[0]?.data as CaseworkSummaryPartData;
    expect(student1).toMatchObject({
      interviewsTotal: 2,
      interviewsDone: 1,
      interviewsScheduled: 1,
      followUpsTotal: 0,
    });

    const class10 = dataset.classes[10]?.parts[0]?.data as CaseworkSummaryPartData;
    expect(class10).toMatchObject({
      interviewsTotal: 2,
      interviewsDone: 1,
      interviewsScheduled: 1,
      followUpsTotal: 1,
      followUpsOpen: 1,
    });

    const est = dataset.establishment.parts[0]?.data as CaseworkSummaryPartData;
    expect(est.interviewsTotal).toBe(2);
    expect(est.followUpsTotal).toBe(1);
  });
});
