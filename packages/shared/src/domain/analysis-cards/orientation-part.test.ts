import { describe, expect, it } from 'vitest';
import type { CardComputeInput, OrientationPartData } from '../../schemas/analysis-cards';
import { calculatePreOrientation } from '../pre-orientation/calculate';
import type { PreOrientationInput } from '../pre-orientation/types';
import { orientationPart } from './orientation-part';

const ST = 1;
const L = 2;

/** Three 1AS-ST students of two classes; ST has a single seat and one student has no wishes. */
function preInput(station: 'T1' | 'T1T2'): PreOrientationInput {
  const student = (id: number, classId: number, classCode: string, math: number, avg: number, wishes = true) => ({
    id,
    nameAr: `تلميذ ${id}`,
    classId,
    classCode,
    levelCode: '1AS',
    sourceStreamCode: 'ST',
    birthDate: '2010-05-01',
    repeatCount: 0,
    marks: { T1: { MATH: math }, T2: { MATH: math } },
    storedAverages: { T1: { value: avg, source: 'IMPORTED' as const }, T2: { value: avg, source: 'IMPORTED' as const } },
    wishes: wishes
      ? [
          { rank: 1, optionId: ST },
          { rank: 2, optionId: L },
        ]
      : [],
  });
  return {
    station,
    schoolYearStartYear: 2026,
    subjectNamesAr: { MATH: 'الرياضيات' },
    curriculum: { '1AS|ST': [{ code: 'MATH', coefficient: 1 }] },
    options: [
      { id: ST, levelCode: '1AS', sourceStreamCode: 'ST', type: 'STREAM', nameAr: 'رياضيات', orderIndex: 1 },
      { id: L, levelCode: '1AS', sourceStreamCode: 'ST', type: 'STREAM', nameAr: 'علوم تجريبية', orderIndex: 2 },
    ],
    profiles: [
      { optionId: ST, defaultThreshold: 10, subjects: [{ subjectCode: 'MATH', coefficient: 1 }] },
      { optionId: L, defaultThreshold: 10, subjects: [{ subjectCode: 'MATH', coefficient: 1 }] },
    ],
    settings: {
      levelStreamRules: { '1AS|ST': { admissionAverage: 10, maxAge: 20, maxRepeats: 3 } },
      targetStreams: {
        [String(ST)]: { classes: 1, maxPerClass: 1, reservedSeats: 0 },
        [String(L)]: { classes: 1, maxPerClass: 30, reservedSeats: 0 },
      },
      enabledUnofferedOptionIds: [],
    },
    students: [student(1, 10, '1AS-ST1', 16, 15), student(2, 10, '1AS-ST1', 12, 11), student(3, 11, '1AS-ST2', 14, 13, false)],
    overrides: [],
    rules: [],
  };
}

function cardInput(orientation: CardComputeInput['orientation'], isSecondary = true): CardComputeInput {
  return {
    subjectNamesAr: {},
    classes: [
      { id: 10, label: 'أولى ثانوي ع ت 1', levelId: 11, levelLabel: 'أولى ثانوي', streamId: 1, streamLabel: 'ع ت', isSecondary },
      { id: 11, label: 'أولى ثانوي ع ت 2', levelId: 11, levelLabel: 'أولى ثانوي', streamId: 1, streamLabel: 'ع ت', isSecondary },
    ],
    students: [],
    findings: [],
    orientation,
  };
}

const data = (p: { data: unknown } | undefined) => p?.data as OrientationPartData;

describe('orientationPart', () => {
  it('produces nothing without a finalized station', () => {
    expect(orientationPart.produce(cardInput(undefined))).toEqual({});
    expect(orientationPart.produce(cardInput({}))).toEqual({});
  });

  it('shows each finalized station of a student: wishes, proposal and placement', () => {
    const t1 = calculatePreOrientation(preInput('T1'));
    const t1t2 = calculatePreOrientation(preInput('T1T2'));
    const out = orientationPart.produce(cardInput({ T1: t1, T1T2: t1t2 }));
    const first = data(out.students![1]);
    expect(first.kind).toBe('STUDENT');
    if (first.kind !== 'STUDENT') return;
    expect(first.stations.map((s) => s.station)).toEqual(['T1', 'T1T2']);
    expect(first.stations[0]).toMatchObject({
      status: 'CANDIDATE',
      placementOutcome: 'PLACED',
      placedOptionNameAr: 'رياضيات',
      grantedWishRank: 1,
    });
    expect(first.stations[0]!.wishes.map((w) => w.optionNameAr)).toEqual(['رياضيات', 'علوم تجريبية']);
    expect(data(out.students![3])).toMatchObject({ kind: 'STUDENT', stations: [{ status: 'NO_WISHES' }, { status: 'NO_WISHES' }] });
  });

  it('counts per status and per placed option for class, level, stream and establishment', () => {
    const out = orientationPart.produce(cardInput({ T1: calculatePreOrientation(preInput('T1')) }));
    const cls = data(out.classes![10]);
    expect(cls).toMatchObject({ kind: 'GROUP', stations: [{ station: 'T1', total: 2, placed: 2 }] });
    if (cls.kind !== 'GROUP') return;
    expect(cls.stations[0]!.byPlacedOption).toEqual([
      { nameAr: 'رياضيات', count: 1 },
      { nameAr: 'علوم تجريبية', count: 1 },
    ]);
    const level = data(out.levels![11]);
    expect(level).toMatchObject({ kind: 'GROUP', stations: [{ total: 3, placed: 2 }] });
    if (level.kind !== 'GROUP') return;
    expect(level.stations[0]!.byStatus).toMatchObject({ CANDIDATE: 2, NO_WISHES: 1 });
    expect(data(out.streams![1])).toMatchObject({ kind: 'GROUP', stations: [{ total: 3 }] });
    expect(data(out.establishment)).toMatchObject({ kind: 'GROUP', stations: [{ station: 'T1', total: 3 }] });
  });

  it('gives no STREAM card outside secondary schools', () => {
    const out = orientationPart.produce(cardInput({ T1: calculatePreOrientation(preInput('T1')) }, false));
    expect(out.streams).toEqual({});
  });
});
