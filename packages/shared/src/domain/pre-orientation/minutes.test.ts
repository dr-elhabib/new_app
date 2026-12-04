import { describe, expect, it } from 'vitest';
import { calculatePreOrientation } from './calculate';
import { buildPreOrientationMinutes } from './minutes';
import type { PreOrientationInput } from './types';

const ST = 1;
const L = 2;
const VOC = 3;

function input(): PreOrientationInput {
  const student = (id: number, nameAr: string, math: number, avg: number, wishes: number[], repeatCount = 0) => ({
    id,
    nameAr,
    classId: 10,
    classCode: '4AM1',
    levelCode: '4AM',
    sourceStreamCode: null,
    birthDate: '2011-04-01',
    repeatCount,
    marks: { T1: { MATH: math } },
    storedAverages: { T1: { value: avg, source: 'IMPORTED' as const } },
    wishes: wishes.map((optionId, i) => ({ rank: i + 1, optionId })),
  });
  return {
    station: 'T1',
    schoolYearStartYear: 2026,
    subjectNamesAr: { MATH: 'الرياضيات' },
    curriculum: { '4AM|': [{ code: 'MATH', coefficient: 1 }] },
    options: [
      { id: ST, levelCode: '4AM', sourceStreamCode: null, type: 'STREAM', nameAr: 'جذع مشترك علوم وتكنولوجيا', orderIndex: 1 },
      { id: L, levelCode: '4AM', sourceStreamCode: null, type: 'STREAM', nameAr: 'جذع مشترك آداب', orderIndex: 2 },
      { id: VOC, levelCode: '4AM', sourceStreamCode: null, type: 'VOCATIONAL_TRAINING', nameAr: 'التكوين المهني', orderIndex: 3 },
    ],
    profiles: [
      { optionId: ST, defaultThreshold: 10, subjects: [{ subjectCode: 'MATH', coefficient: 1 }] },
      { optionId: L, defaultThreshold: 10, subjects: [{ subjectCode: 'MATH', coefficient: 1 }] },
    ],
    settings: {
      levelStreamRules: { '4AM|': { admissionAverage: 10, maxAge: 20, maxRepeats: 1 } },
      targetStreams: {
        [String(ST)]: { classes: 1, maxPerClass: 30, reservedSeats: 0, threshold: 12 },
        [String(L)]: { classes: 1, maxPerClass: 30, reservedSeats: 0 },
      },
      enabledUnofferedOptionIds: [],
    },
    students: [
      student(1, 'أمين', 15, 14, [ST, L]),
      student(2, 'سارة', 11, 11, [L]),
      student(3, 'ياسين', 6, 7, [VOC, L], 1),
    ],
    overrides: [{ studentId: 2, phase: 'PLACEMENT', optionId: ST, reasonAr: 'قرار مجلس القسم' }],
    rules: [],
  };
}

describe('buildPreOrientationMinutes', () => {
  const inputs = input();
  const view = buildPreOrientationMinutes({
    inputs,
    result: calculatePreOrientation(inputs),
    finalizedAt: '2026-12-04T10:00:00.000Z',
  });

  it('lists each stream with its seats and a note when this year changed the threshold', () => {
    const st = view.streams.find((s) => s.nameAr === 'جذع مشترك علوم وتكنولوجيا')!;
    expect(st.thresholdNoteAr).toBe('عتبة معدّلة هذه السنة: 12 (عتبة الملمح 10)');
    expect(view.streams.find((s) => s.nameAr === 'جذع مشترك آداب')!.thresholdNoteAr).toBeNull();
    expect(st.students.map((s) => s.nameAr)).toEqual(['أمين', 'سارة']);
  });

  it('marks a placement outside the student wishes', () => {
    const sara = view.streams.flatMap((s) => s.students).find((s) => s.nameAr === 'سارة')!;
    expect(sara.noteAr).toBe('خارج الرغبات');
    expect(view.overrides).toEqual([
      { nameAr: 'سارة', classCode: '4AM1', phaseAr: 'التوزيع', optionNameAr: 'جذع مشترك علوم وتكنولوجيا', reasonAr: 'قرار مجلس القسم', outsideWishes: true },
    ]);
  });

  it('lists vocational proposals per option, without seats', () => {
    expect(view.vocational).toEqual([
      { nameAr: 'التكوين المهني', students: [expect.objectContaining({ nameAr: 'ياسين' })] },
    ]);
    expect(view.lists.find((l) => l.titleAr === 'مغادرة متوقعة')?.students.map((s) => s.nameAr)).toEqual(['ياسين']);
  });

  it('carries the station, the reference date and the counts', () => {
    expect(view).toMatchObject({ station: 'T1', stationLabelAr: 'ف1 — الفصل الأول', referenceDate: '2026-12-31' });
    expect(view.counts[0]).toEqual({ labelAr: 'مجموع التلاميذ', count: 3 });
  });
});
