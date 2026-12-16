import { describe, expect, it } from 'vitest';
import type { ResolvedRule } from '../findings';
import { calculateProgressiveOrientation } from './calculate';
import { evaluateProgressiveStation } from './evaluate';
import type {
  ProgressiveOption,
  ProgressivePoint,
  ProgressiveProfile,
  ProgressiveStudentInput,
  ProgressiveWishChange,
} from './types';

const SUBJECT_NAMES_AR = { MATH: 'الرياضيات', PHYS: 'الفيزياء', ARAB: 'العربية', FREN: 'الفرنسية' };

const OPTIONS: ProgressiveOption[] = [
  { id: 1, levelCode: '4AM', sourceStreamCode: null, type: 'STREAM', nameAr: 'جذع مشترك علوم وتكنولوجيا', orderIndex: 1 },
  { id: 2, levelCode: '4AM', sourceStreamCode: null, type: 'STREAM', nameAr: 'جذع مشترك آداب', orderIndex: 2 },
  { id: 3, levelCode: '4AM', sourceStreamCode: null, type: 'VOCATIONAL_TRAINING', nameAr: 'التكوين المهني', orderIndex: 3 },
  { id: 4, levelCode: '1AS', sourceStreamCode: 'ST', type: 'STREAM', nameAr: 'علوم تجريبية', orderIndex: 1 },
  { id: 5, levelCode: '1AS', sourceStreamCode: 'L', type: 'STREAM', nameAr: 'لغات أجنبية', orderIndex: 1 },
];

const PROFILES: ProgressiveProfile[] = [
  {
    optionId: 1,
    defaultThreshold: 12,
    subjects: [
      { subjectCode: 'MATH', coefficient: 4 },
      { subjectCode: 'PHYS', coefficient: 3 },
    ],
  },
  {
    optionId: 2,
    defaultThreshold: 11,
    subjects: [
      { subjectCode: 'ARAB', coefficient: 4 },
      { subjectCode: 'FREN', coefficient: 2 },
    ],
  },
  {
    optionId: 4,
    defaultThreshold: 12,
    subjects: [{ subjectCode: 'MATH', coefficient: 4 }],
  },
  {
    optionId: 5,
    defaultThreshold: 12,
    subjects: [{ subjectCode: 'ARAB', coefficient: 4 }],
  },
];

const CURRICULUM = {
  '4AM|': [
    { code: 'MATH', coefficient: 4 },
    { code: 'PHYS', coefficient: 2 },
    { code: 'ARAB', coefficient: 5 },
    { code: 'FREN', coefficient: 3 },
  ],
  '1AS|ST': [
    { code: 'MATH', coefficient: 4 },
    { code: 'ARAB', coefficient: 2 },
  ],
  '1AS|L': [
    { code: 'ARAB', coefficient: 5 },
  ],
};

function makeStudent(
  overrides: Partial<ProgressiveStudentInput> & { id: number; nameAr: string },
): ProgressiveStudentInput {
  return {
    classId: 1,
    classCode: '4AM1',
    levelCode: '4AM',
    sourceStreamCode: null,
    birthDate: '2012-01-01',
    repeatCount: 0,
    marks: {
      T1: { MATH: 14, PHYS: 13, ARAB: 13, FREN: 13 },
      T2: { MATH: 14, PHYS: 13, ARAB: 13, FREN: 13 },
    },
    storedAverages: {
      T1: { average: 13.5, source: 'COMPUTED' },
      T2: { average: 13.5, source: 'COMPUTED' },
    },
    wishes: [
      { rank: 1, optionId: 1 },
      { rank: 2, optionId: 2 },
    ],
    ...overrides,
  };
}

function buildPoint(
  station: 'T1' | 'T1T2',
  students: ProgressiveStudentInput[],
  generatedAt: string,
  _unusedFinalizedAt: string,
  options: ProgressiveOption[] = OPTIONS,
): ProgressivePoint {
  return evaluateProgressiveStation({
    station,
    schoolYearStartYear: 2026,
    generatedAt,
    subjectNamesAr: SUBJECT_NAMES_AR,
    curriculum: CURRICULUM,
    options,
    profiles: PROFILES,
    students,
  });
}

function makeRule(
  id: number,
  diagnosisId: number,
  titleAr: string,
  conditions: ResolvedRule['conditions'],
  proposeGroup = false,
): ResolvedRule {
  return {
    id,
    target: 'STUDENT',
    combine: 'AND',
    conditions,
    proposeGroup,
    levelCodes: [],
    diagnosis: {
      id: diagnosisId,
      code: `DIAG_${diagnosisId}`,
      titleAr,
      categoryId: 1,
      categoryNameAr: 'التوجيه',
      supports: { students: [], counselors: [], procedures: [], sheds: [] },
    },
  };
}

const DEFAULT_RULES: ResolvedRule[] = [
  makeRule(1, 101, 'تغيّر الاقتراح', [{ metric: { kind: 'PROPOSAL_CHANGED' }, min: { value: 1, inclusive: true } }]),
  makeRule(2, 102, 'تراجع ملمح الرغبة 1', [{ metric: { kind: 'WISH_PROFILE_DELTA', wish: 1 }, max: { value: -1, inclusive: true } }], true),
  makeRule(3, 103, 'عدم توافق الرغبة 1', [{ metric: { kind: 'WISH_COMPATIBILITY', wish: 1 }, max: { value: 1, inclusive: true } }], true),
  makeRule(4, 104, 'الانتقال إلى إعادة أو مغادرة', [{ metric: { kind: 'STATUS_DOWNGRADE' }, min: { value: 1, inclusive: true } }]),
  makeRule(5, 105, 'تلميذ في الانتظار', [{ metric: { kind: 'WAITING' }, min: { value: 1, inclusive: true } }]),
  makeRule(6, 106, 'قدرة غير مستغلة', [{ metric: { kind: 'UNTAPPED_PROFILE_GAP' }, min: { value: 2, inclusive: true } }]),
  makeRule(7, 107, 'نقص مستمر', [{ metric: { kind: 'PERSISTENT_MISSING' }, min: { value: 1, inclusive: true } }]),
  makeRule(8, 108, 'تغيير الرغبات', [{ metric: { kind: 'WISH_CHANGES' }, min: { value: 1, inclusive: true } }]),
];

describe('calculateProgressiveOrientation', () => {
  it('swap of wishes 1 and 2 compares the same option', () => {
    // ف1: ST(opt 1) profile = (12.4*4 + 12.4*3)/7 = 12.4, L(opt 2) profile = 13.0
    const s1 = makeStudent({
      id: 1,
      nameAr: 'أحمد',
      marks: { T1: { MATH: 12.4, PHYS: 12.4, ARAB: 13, FREN: 13 } },
      wishes: [{ rank: 1, optionId: 1 }, { rank: 2, optionId: 2 }],
    });
    // ف2: wishes swapped -> wish 1 is L(opt 2) with profile 12.0, wish 2 is ST(opt 1) with profile 10.9
    // Note: T1T2 pre-orientation averages T1 and T2 marks:
    // For L avg = 12.0 when T1=13 -> T2=11.0; for ST avg = 10.9 when T1=12.4 -> T2=9.4
    const s2 = makeStudent({
      id: 1,
      nameAr: 'أحمد',
      marks: {
        T1: { MATH: 12.4, PHYS: 12.4, ARAB: 13, FREN: 13 },
        T2: { MATH: 9.4, PHYS: 9.4, ARAB: 11, FREN: 11 },
      },
      wishes: [{ rank: 1, optionId: 2 }, { rank: 2, optionId: 1 }],
    });

    const prev = buildPoint('T1', [s1], '2026-12-10T10:00:00Z', '2026-12-11T10:00:00Z');
    const cur = buildPoint('T1T2', [s2], '2027-03-10T10:00:00Z', '2027-03-11T10:00:00Z');
    const res = calculateProgressiveOrientation({
      station: 'T1T2',
      current: cur,
      previous: prev,
      desireChanges: [],
      rules: DEFAULT_RULES,
      subjectNamesAr: SUBJECT_NAMES_AR,
    });

    const row = res.students[0]!;
    expect(row.metrics.wishProfileDeltas[1]).toBeCloseTo(-1.0, 2);
    expect(row.metrics.wishProfileDeltas[2]).toBeCloseTo(-1.5, 2);
  });

  it('arrival gets no comparison metrics and is listed, and departure is listed, not dropped', () => {
    const staying = makeStudent({ id: 1, nameAr: 'أحمد' });
    const departing = makeStudent({ id: 2, nameAr: 'خالد' });
    const arriving = makeStudent({ id: 3, nameAr: 'سارة' });

    const prev = buildPoint('T1', [staying, departing], '2026-12-10T10:00:00Z', '2026-12-11T10:00:00Z');
    const cur = buildPoint('T1T2', [staying, arriving], '2027-03-10T10:00:00Z', '2027-03-11T10:00:00Z');
    const res = calculateProgressiveOrientation({
      station: 'T1T2',
      current: cur,
      previous: prev,
      desireChanges: [],
      rules: [],
      subjectNamesAr: SUBJECT_NAMES_AR,
    });

    expect(res.departures).toEqual([{ studentId: 2, nameAr: 'خالد', classCode: '4AM1' }]);
    const arrivalRow = res.students.find((s) => s.studentId === 3)!;
    expect(arrivalRow.arrival).toBe(true);
    expect(arrivalRow.previous).toBeNull();
    expect(arrivalRow.metrics.proposalChanged).toBeNull();
    expect(arrivalRow.metrics.statusDowngrade).toBeNull();
    expect(arrivalRow.metrics.persistentMissing).toBeNull();
    expect(arrivalRow.metrics.wishProfileDeltas).toEqual({});
    expect(res.overview).toMatchObject({ compared: 1, arrivals: 1, departures: 1 });
  });

  it('without previous point comparison metrics are null and rules on them give no finding', () => {
    const s = makeStudent({ id: 1, nameAr: 'أحمد' });
    const cur = buildPoint('T1T2', [s], '2027-03-10T10:00:00Z', '2027-03-11T10:00:00Z');
    const res = calculateProgressiveOrientation({
      station: 'T1T2',
      current: cur,
      previous: null,
      desireChanges: [],
      rules: DEFAULT_RULES,
      subjectNamesAr: SUBJECT_NAMES_AR,
    });

    const row = res.students[0]!;
    expect(row.metrics.proposalChanged).toBeNull();
    expect(row.metrics.wishProfileDeltas).toEqual({});
    expect(row.metrics.statusDowngrade).toBeNull();
    expect(row.metrics.persistentMissing).toBeNull();
    expect(res.findings.filter((f) => [1, 2, 4, 7].includes(f.ruleId))).toHaveLength(0);
  });

  it('vocational wish never fires a profile rule', () => {
    const s = makeStudent({
      id: 1,
      nameAr: 'أحمد',
      wishes: [{ rank: 1, optionId: 3 }],
    });
    const prev = buildPoint('T1', [s], '2026-12-10T10:00:00Z', '2026-12-11T10:00:00Z');
    const cur = buildPoint('T1T2', [s], '2027-03-10T10:00:00Z', '2027-03-11T10:00:00Z');
    const res = calculateProgressiveOrientation({
      station: 'T1T2',
      current: cur,
      previous: prev,
      desireChanges: [],
      rules: DEFAULT_RULES,
      subjectNamesAr: SUBJECT_NAMES_AR,
    });

    const row = res.students[0]!;
    expect(row.metrics.wishProfileDeltas[1]).toBeNull();
    expect(row.metrics.wishCompatibility[1]).toBeNull();
    expect(res.findings.filter((f) => f.ruleId === 2 || f.ruleId === 3)).toHaveLength(0);
  });

  it('untapped gap ignores vocational and other-stream options', () => {
    // 1AS ST student who wished for vocational only? No, wished for 1AS ST (opt 4, profile 10)
    // while 1AS L (opt 5) has ARAB=18 (other stream) and 4AM opt 2 has ARAB=18 (other level).
    const s = makeStudent({
      id: 1,
      nameAr: 'ياسين',
      classCode: '1AS1',
      levelCode: '1AS',
      sourceStreamCode: 'ST',
      marks: {
        T1: { MATH: 10, ARAB: 18 },
        T2: { MATH: 10, ARAB: 18 },
      },
      wishes: [{ rank: 1, optionId: 4 }],
    });
    const cur = buildPoint('T1T2', [s], '2027-03-10T10:00:00Z', '2027-03-11T10:00:00Z');
    const res = calculateProgressiveOrientation({
      station: 'T1T2',
      current: cur,
      previous: null,
      desireChanges: [],
      rules: DEFAULT_RULES,
      subjectNamesAr: SUBJECT_NAMES_AR,
    });

    // No other STREAM option for (1AS, ST) -> untappedProfileGap is null
    expect(res.students[0]!.metrics.untappedProfileGap).toBeNull();
  });

  it('wish changes counted only inside the window; later ones listed apart; inverted window counts zero and warns', () => {
    const s = makeStudent({ id: 1, nameAr: 'أحمد' });
    const prev = buildPoint('T1', [s], '2026-12-10T10:00:00Z', '2026-12-11T10:00:00Z');
    const cur = buildPoint('T1T2', [s], '2027-03-10T10:00:00Z', '2027-03-11T10:00:00Z');

    const changes: ProgressiveWishChange[] = [
      { id: 1, studentId: 1, changedAt: '2026-12-09T10:00:00Z', source: 'GRID', before: [], after: [{ rank: 1, optionId: 1 }], reasonAr: null },
      { id: 2, studentId: 1, changedAt: '2027-01-15T10:00:00Z', source: 'ENTRY', before: [{ rank: 1, optionId: 1 }], after: [{ rank: 1, optionId: 2 }], reasonAr: 'مقابلة' },
      { id: 3, studentId: 1, changedAt: '2027-03-12T10:00:00Z', source: 'ENTRY', before: [{ rank: 1, optionId: 2 }], after: [{ rank: 1, optionId: 1 }], reasonAr: 'بعد ف2' },
    ];

    const res = calculateProgressiveOrientation({
      station: 'T1T2',
      current: cur,
      previous: prev,
      desireChanges: changes,
      rules: DEFAULT_RULES,
      subjectNamesAr: SUBJECT_NAMES_AR,
    });
    expect(res.students[0]!.wishChanges.map((c) => c.id)).toEqual([2]);
    expect(res.students[0]!.laterWishChanges.map((c) => c.id)).toEqual([3]);
    expect(res.students[0]!.metrics.wishChanges).toBe(1);

    // Inverted window: prev.generatedAt >= cur.generatedAt
    const prevAfter = buildPoint('T1', [s], '2027-04-01T10:00:00Z', '2027-04-02T10:00:00Z');
    const inv = calculateProgressiveOrientation({
      station: 'T1T2',
      current: cur,
      previous: prevAfter,
      desireChanges: changes,
      rules: DEFAULT_RULES,
      subjectNamesAr: SUBJECT_NAMES_AR,
    });
    expect(inv.students[0]!.metrics.wishChanges).toBe(0);
  });

  it('T1 station: first entry not counted as a change', () => {
    const s = makeStudent({ id: 1, nameAr: 'أحمد' });
    const cur = buildPoint('T1', [s], '2026-12-10T10:00:00Z', '2026-12-11T10:00:00Z');
    const changes: ProgressiveWishChange[] = [
      { id: 1, studentId: 1, changedAt: '2026-11-01T10:00:00Z', source: 'GRID', before: [], after: [{ rank: 1, optionId: 1 }], reasonAr: null },
      { id: 2, studentId: 1, changedAt: '2026-12-01T10:00:00Z', source: 'ENTRY', before: [{ rank: 1, optionId: 1 }], after: [{ rank: 1, optionId: 2 }], reasonAr: null },
    ];
    const res = calculateProgressiveOrientation({
      station: 'T1',
      current: cur,
      previous: null,
      desireChanges: changes,
      rules: DEFAULT_RULES,
      subjectNamesAr: SUBJECT_NAMES_AR,
    });
    expect(res.overview).toBeNull();
    expect(res.movement).toEqual([]);
    expect(res.students[0]!.wishChanges.map((c) => c.id)).toEqual([2]);
    expect(res.students[0]!.metrics.wishChanges).toBe(1);
  });

  it('result identical for shuffled student order (20 permutations)', () => {
    const students = [
      makeStudent({ id: 1, nameAr: 'أحمد', classCode: '4AM1' }),
      makeStudent({ id: 2, nameAr: 'سارة', classCode: '4AM1' }),
      makeStudent({ id: 3, nameAr: 'كريم', classCode: '4AM2', wishes: [{ rank: 1, optionId: 2 }] }),
    ];
    const prev = buildPoint('T1', students, '2026-12-10T10:00:00Z', '2026-12-11T10:00:00Z');
    const cur = buildPoint('T1T2', students, '2027-03-10T10:00:00Z', '2027-03-11T10:00:00Z');
    const baseline = calculateProgressiveOrientation({
      station: 'T1T2',
      current: cur,
      previous: prev,
      desireChanges: [],
      rules: DEFAULT_RULES,
      subjectNamesAr: SUBJECT_NAMES_AR,
    });

    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < 20; i++) {
      const shuffled = [...students].sort(() => rand() - 0.5);
      const curShuffled = buildPoint('T1T2', shuffled, '2027-03-10T10:00:00Z', '2027-03-11T10:00:00Z');
      const res = calculateProgressiveOrientation({
        station: 'T1T2',
        current: curShuffled,
        previous: prev,
        desireChanges: [],
        rules: DEFAULT_RULES,
        subjectNamesAr: SUBJECT_NAMES_AR,
      });
      expect(res.students.map((s) => s.studentId)).toEqual(baseline.students.map((s) => s.studentId));
      expect(res.findings).toEqual(baseline.findings);
    }
  });

  it('seeded-style rules fire on exactly the expected students at both stations', () => {
    const sDrop = makeStudent({
      id: 1,
      nameAr: 'تراجع',
      marks: {
        T1: { MATH: 13, PHYS: 13, ARAB: 12, FREN: 12 },
        T2: { MATH: 9, PHYS: 9, ARAB: 12, FREN: 12 },
      },
      wishes: [{ rank: 1, optionId: 1 }, { rank: 2, optionId: 2 }],
    });
    const sMissing = makeStudent({
      id: 2,
      nameAr: 'ناقص',
      wishes: [],
    });

    const prev = buildPoint('T1', [sDrop, sMissing], '2026-12-10T10:00:00Z', '2026-12-11T10:00:00Z');
    const cur = buildPoint('T1T2', [sDrop, sMissing], '2027-03-10T10:00:00Z', '2027-03-11T10:00:00Z');

    const t1Res = calculateProgressiveOrientation({
      station: 'T1',
      current: prev,
      previous: null,
      desireChanges: [],
      rules: DEFAULT_RULES,
      subjectNamesAr: SUBJECT_NAMES_AR,
    });
    expect(t1Res.findings).toHaveLength(0);

    const t2Res = calculateProgressiveOrientation({
      station: 'T1T2',
      current: cur,
      previous: prev,
      desireChanges: [],
      rules: DEFAULT_RULES,
      subjectNamesAr: SUBJECT_NAMES_AR,
    });
    const dropFindings = t2Res.findings
      .filter((f) => f.target.kind === 'STUDENT' && f.target.id === 1)
      .map((f) => f.ruleId);
    expect(dropFindings).toContain(2); // WISH_PROFILE_DELTA <= -1
    const missingFindings = t2Res.findings
      .filter((f) => f.target.kind === 'STUDENT' && f.target.id === 2)
      .map((f) => f.ruleId);
    expect(missingFindings).toContain(7); // PERSISTENT_MISSING >= 1
  });

  it('emptied wishes: after=[] counts as change, wishProfileDeltas empty, no throw', () => {
    const sPrev = makeStudent({ id: 1, nameAr: 'أحمد' });
    const sCur = makeStudent({ id: 1, nameAr: 'أحمد', wishes: [] });
    const prev = buildPoint('T1', [sPrev], '2026-12-10T10:00:00Z', '2026-12-11T10:00:00Z');
    const cur = buildPoint('T1T2', [sCur], '2027-03-10T10:00:00Z', '2027-03-11T10:00:00Z');
    const changes: ProgressiveWishChange[] = [
      { id: 1, studentId: 1, changedAt: '2027-01-10T10:00:00Z', source: 'ENTRY', before: [{ rank: 1, optionId: 1 }], after: [], reasonAr: null },
    ];
    const res = calculateProgressiveOrientation({
      station: 'T1T2',
      current: cur,
      previous: prev,
      desireChanges: changes,
      rules: DEFAULT_RULES,
      subjectNamesAr: SUBJECT_NAMES_AR,
    });
    expect(res.students[0]!.metrics.wishChanges).toBe(1);
    expect(res.students[0]!.metrics.wishProfileDeltas).toEqual({});
  });

  it('option missing from ف2 options: no throw and delta null', () => {
    const opt99: ProgressiveOption = {
      id: 99,
      levelCode: '4AM',
      sourceStreamCode: null,
      type: 'STREAM',
      nameAr: 'شعبة محذوفة',
      orderIndex: 9,
    };
    const sPrev = makeStudent({ id: 1, nameAr: 'أحمد', wishes: [{ rank: 1, optionId: 99 }] });
    const sCur = makeStudent({ id: 1, nameAr: 'أحمد', wishes: [{ rank: 1, optionId: 1 }] });
    const prev = buildPoint('T1', [sPrev], '2026-12-10T10:00:00Z', '2026-12-11T10:00:00Z', [...OPTIONS, opt99]);
    prev.students[0]!.point.profileAverages[99] = 14;
    const cur = buildPoint('T1T2', [sCur], '2027-03-10T10:00:00Z', '2027-03-11T10:00:00Z');
    delete cur.students[0]!.point.profileAverages[1];

    const res = calculateProgressiveOrientation({
      station: 'T1T2',
      current: cur,
      previous: prev,
      desireChanges: [],
      rules: DEFAULT_RULES,
      subjectNamesAr: SUBJECT_NAMES_AR,
    });
    expect(res.students[0]!.metrics.wishProfileDeltas[1]).toBeNull();
  });

  it('computes FULL, PARTIAL (not proposed), and NONE compatibility with subject thresholds', () => {
    const profilesWithSubjectThreshold: ProgressiveProfile[] = [
      {
        optionId: 1,
        defaultThreshold: 12,
        subjects: [
          { subjectCode: 'MATH', coefficient: 4, threshold: 10 },
          { subjectCode: 'PHYS', coefficient: 3, threshold: 10 },
        ],
      },
      {
        optionId: 2,
        defaultThreshold: 11,
        subjects: [
          { subjectCode: 'ARAB', coefficient: 4, threshold: 10 },
          { subjectCode: 'FREN', coefficient: 2, threshold: 10 },
        ],
      },
    ];
    const sFull = makeStudent({
      id: 1,
      nameAr: 'كامل',
      marks: { T1: { MATH: 13, PHYS: 11, ARAB: 12, FREN: 12 } },
      wishes: [{ rank: 1, optionId: 1 }],
    });
    const sPartial = makeStudent({
      id: 2,
      nameAr: 'جزئي',
      marks: { T1: { MATH: 16, PHYS: 9, ARAB: 12, FREN: 12 } },
      wishes: [{ rank: 1, optionId: 1 }],
    });
    const sNone = makeStudent({
      id: 3,
      nameAr: 'غير متوافق',
      marks: { T1: { MATH: 10, PHYS: 11, ARAB: 12, FREN: 12 } },
      wishes: [{ rank: 1, optionId: 1 }],
    });
    const sPartialThenFull = makeStudent({
      id: 4,
      nameAr: 'جزئي ثم كامل',
      marks: { T1: { MATH: 16, PHYS: 9, ARAB: 12, FREN: 12 } },
      wishes: [
        { rank: 1, optionId: 1 },
        { rank: 2, optionId: 2 },
      ],
    });
    const pt = evaluateProgressiveStation({
      station: 'T1',
      schoolYearStartYear: 2026,
      generatedAt: '2026-12-10T10:00:00Z',
      subjectNamesAr: SUBJECT_NAMES_AR,
      curriculum: CURRICULUM,
      options: OPTIONS,
      profiles: profilesWithSubjectThreshold,
      students: [sFull, sPartial, sNone, sPartialThenFull],
    });
    const res = calculateProgressiveOrientation({
      station: 'T1',
      current: pt,
      previous: null,
      desireChanges: [],
      rules: DEFAULT_RULES,
      subjectNamesAr: SUBJECT_NAMES_AR,
    });

    const fullRow = res.students.find((r) => r.studentId === 1)!;
    expect(fullRow.current.wishes[0]!.compatibility).toBe('FULL');
    expect(fullRow.current.wishes[0]!.satisfied).toBe(true);
    expect(fullRow.current.wishes[0]!.belowThresholdSubjects).toEqual([]);
    expect(fullRow.current.proposedOptionId).toBe(1);
    expect(fullRow.current.placementOutcome).toBe('PLACED');
    expect(fullRow.metrics.wishCompatibility[1]).toBe(2);

    const partialRow = res.students.find((r) => r.studentId === 2)!;
    expect(partialRow.current.wishes[0]!.compatibility).toBe('PARTIAL');
    expect(partialRow.current.wishes[0]!.satisfied).toBe(false);
    expect(partialRow.current.wishes[0]!.belowThresholdSubjects).toEqual([
      { subjectCode: 'PHYS', subjectNameAr: 'الفيزياء', mark: 9, threshold: 10 },
    ]);
    expect(partialRow.current.proposedOptionId).toBeNull();
    expect(partialRow.current.placementOutcome).toBe('WAITING');
    expect(partialRow.metrics.wishCompatibility[1]).toBe(1);

    const noneRow = res.students.find((r) => r.studentId === 3)!;
    expect(noneRow.current.wishes[0]!.compatibility).toBe('NONE');
    expect(noneRow.current.wishes[0]!.satisfied).toBe(false);
    expect(noneRow.current.proposedOptionId).toBeNull();
    expect(noneRow.current.placementOutcome).toBe('WAITING');
    expect(noneRow.metrics.wishCompatibility[1]).toBe(0);

    const partialThenFullRow = res.students.find((r) => r.studentId === 4)!;
    expect(partialThenFullRow.current.wishes[0]!.compatibility).toBe('PARTIAL');
    expect(partialThenFullRow.current.wishes[1]!.compatibility).toBe('FULL');
    expect(partialThenFullRow.current.proposedOptionId).toBe(2);
    expect(partialThenFullRow.current.placementOutcome).toBe('PLACED');

    // Rule 3 matches PARTIAL (<= 1) and NONE (<= 1), not FULL (2)
    const rule3Findings = res.findings
      .filter((f) => f.ruleId === 3)
      .map((f) => Number(f.target.id))
      .sort((a, b) => a - b);
    expect(rule3Findings).toEqual([2, 3, 4]);
  });

  it('evaluates SUBJECT_AVERAGE (student & class) and WISH_PROFILE rules', () => {
    const s1 = makeStudent({
      id: 1,
      nameAr: 'ضعيف رياضيات',
      marks: { T1: { MATH: 8, PHYS: 12, ARAB: 14, FREN: 13 } },
      wishes: [{ rank: 1, optionId: 1 }],
    });
    const s2 = makeStudent({
      id: 2,
      nameAr: 'ممتاز رياضيات',
      marks: { T1: { MATH: 16, PHYS: 14, ARAB: 14, FREN: 13 } },
      wishes: [{ rank: 1, optionId: 1 }],
    });
    const pt = evaluateProgressiveStation({
      station: 'T1',
      schoolYearStartYear: 2026,
      generatedAt: '2026-12-10T10:00:00Z',
      subjectNamesAr: SUBJECT_NAMES_AR,
      curriculum: CURRICULUM,
      options: OPTIONS,
      profiles: PROFILES,
      students: [s1, s2],
    });
    const rules: ResolvedRule[] = [
      makeRule(201, 201, 'ضعف في الرياضيات', [
        { metric: { kind: 'SUBJECT_AVERAGE', subject: 'MATH' }, max: { value: 10, inclusive: false } },
      ]),
      makeRule(202, 202, 'ملمح الرغبة 1 ضعيف', [
        { metric: { kind: 'WISH_PROFILE', wish: 1 }, max: { value: 11, inclusive: false } },
      ]),
      {
        ...makeRule(203, 203, 'معدل القسم في الرياضيات >= 12', [
          { metric: { kind: 'SUBJECT_AVERAGE', subject: 'MATH' }, min: { value: 12, inclusive: true } },
        ]),
        target: 'CLASS',
      },
    ];
    const res = calculateProgressiveOrientation({
      station: 'T1',
      current: pt,
      previous: null,
      desireChanges: [],
      rules,
      subjectNamesAr: SUBJECT_NAMES_AR,
    });

    expect(res.findings.filter((f) => f.ruleId === 201).map((f) => f.target.id)).toEqual([1]);
    expect(res.findings.filter((f) => f.ruleId === 202).map((f) => f.target.id)).toEqual([1]);
    expect(res.findings.filter((f) => f.ruleId === 203).map((f) => f.target.kind)).toEqual(['CLASS']);
  });
});
