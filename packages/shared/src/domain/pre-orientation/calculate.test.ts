import { describe, expect, it } from 'vitest';
import type { ResolvedRule } from '../findings';
import {
  ageReferenceDateForSchoolYear,
  calculatePreOrientation,
  computeAgeAtReferenceDate,
  computePreOrientationReadiness,
  diffPreOrientationStations,
} from './calculate';
import type { PreOrientationInput, PreOrientationOption, PreOrientationProfile, PreOrientationStudent } from './types';

const OPTIONS: PreOrientationOption[] = [
  { id: 1, levelCode: '4AM', sourceStreamCode: null, type: 'STREAM', nameAr: 'جذع مشترك علوم وتكنولوجيا', orderIndex: 1 },
  { id: 2, levelCode: '4AM', sourceStreamCode: null, type: 'STREAM', nameAr: 'جذع مشترك آداب', orderIndex: 2 },
  { id: 3, levelCode: '4AM', sourceStreamCode: null, type: 'VOCATIONAL_EDUCATION', nameAr: 'التعليم المهني', orderIndex: 3 },
  { id: 4, levelCode: '4AM', sourceStreamCode: null, type: 'VOCATIONAL_TRAINING', nameAr: 'التكوين المهني', orderIndex: 4 },
  { id: 5, levelCode: '1AS', sourceStreamCode: 'ST', type: 'STREAM', nameAr: 'علوم تجريبية', orderIndex: 1 },
];

const PROFILES: PreOrientationProfile[] = [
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
    optionId: 5,
    defaultThreshold: 12,
    subjects: [
      { subjectCode: 'MATH', coefficient: 4 },
      { subjectCode: 'SCI', coefficient: 4 },
    ],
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
    { code: 'SCI', coefficient: 4 },
  ],
};

function makeStudent(overrides: Partial<PreOrientationStudent> & { id: number; nameAr: string }): PreOrientationStudent {
  return {
    classId: 10,
    classCode: '4AM1',
    levelCode: '4AM',
    sourceStreamCode: null,
    birthDate: '2010-06-15',
    repeatCount: 0,
    marks: {
      T1: { MATH: 14, PHYS: 14, ARAB: 13, FREN: 12 },
    },
    storedAverages: {
      T1: { value: 13.5, source: 'IMPORTED' },
    },
    wishes: [
      { rank: 1, optionId: 1 },
      { rank: 2, optionId: 2 },
    ],
    ...overrides,
  };
}

function baseInput(overrides: Partial<PreOrientationInput> = {}): PreOrientationInput {
  return {
    station: 'T1',
    schoolYearStartYear: 2025,
    subjectNamesAr: {
      MATH: 'الرياضيات',
      PHYS: 'الفيزياء',
      ARAB: 'اللغة العربية',
      FREN: 'اللغة الفرنسية',
      SCI: 'العلوم الطبيعية',
    },
    curriculum: CURRICULUM,
    options: OPTIONS,
    profiles: PROFILES,
    settings: {
      levelStreamRules: {
        '4AM|': { admissionAverage: 10, maxAge: 16, maxRepeats: 1 },
        '1AS|ST': { admissionAverage: 10, maxAge: 17, maxRepeats: 1 },
      },
      targetStreams: {
        '1': { classes: 1, maxPerClass: 2, reservedSeats: 0 },
        '2': { classes: 1, maxPerClass: 5, reservedSeats: 0 },
        '5': { classes: 1, maxPerClass: 3, reservedSeats: 0 },
      },
    },
    students: [],
    overrides: [],
    rules: [],
    ...overrides,
  };
}

describe('pre-orientation pure domain engine', () => {
  it('1. full stream evicts the lowest-priority admitted student, never the highest', () => {
    // Stream 1 has 1 seat (1 class * 2 - 1 reserved = 1 seat)
    const sHigh = makeStudent({
      id: 1,
      nameAr: 'الأعلى',
      marks: { T1: { MATH: 16, PHYS: 16, ARAB: 12, FREN: 12 } },
      storedAverages: { T1: { value: 15, source: 'IMPORTED' } },
      wishes: [{ rank: 1, optionId: 1 }, { rank: 2, optionId: 2 }],
    });
    const sLow = makeStudent({
      id: 2,
      nameAr: 'الأدنى',
      marks: { T1: { MATH: 12.5, PHYS: 12.5, ARAB: 13, FREN: 13 } },
      storedAverages: { T1: { value: 12.5, source: 'IMPORTED' } },
      wishes: [{ rank: 1, optionId: 1 }, { rank: 2, optionId: 2 }],
    });
    const sMid = makeStudent({
      id: 3,
      nameAr: 'المتوسط',
      marks: { T1: { MATH: 14, PHYS: 14, ARAB: 13, FREN: 13 } },
      storedAverages: { T1: { value: 14, source: 'IMPORTED' } },
      wishes: [{ rank: 1, optionId: 1 }, { rank: 2, optionId: 2 }],
    });

    const input = baseInput({
      settings: {
        levelStreamRules: { '4AM|': { admissionAverage: 10, maxAge: 16, maxRepeats: 1 } },
        targetStreams: {
          '1': { classes: 1, maxPerClass: 2, reservedSeats: 1 }, // 1 seat
          '2': { classes: 1, maxPerClass: 5, reservedSeats: 0 },
        },
      },
      // Put lowest first, highest second, mid third
      students: [sLow, sHigh, sMid],
    });

    const res = calculatePreOrientation(input);
    const st1 = res.streams.find((s) => s.optionId === 1)!;
    expect(st1.admittedStudentIds).toEqual([1]); // sHigh kept, sMid & sLow evicted
    const rowLow = res.students.find((s) => s.studentId === 2)!;
    const rowMid = res.students.find((s) => s.studentId === 3)!;
    expect(rowLow.placedOptionId).toBe(2);
    expect(rowMid.placedOptionId).toBe(2);
  });

  it('2. EXPECTED_REPEAT and EXPECTED_LEAVE are separate statuses and neither is distributed', () => {
    const repeater = makeStudent({
      id: 1,
      nameAr: 'معيد',
      birthDate: '2010-05-01', // age 15 <= 16
      repeatCount: 0, // < maxRepeats (1)
      storedAverages: { T1: { value: 8.5, source: 'IMPORTED' } },
      wishes: [{ rank: 1, optionId: 1 }, { rank: 2, optionId: 3 }],
    });
    const leaver = makeStudent({
      id: 2,
      nameAr: 'مغادر',
      birthDate: '2007-01-01', // age 18 > 16
      repeatCount: 0,
      storedAverages: { T1: { value: 8.5, source: 'IMPORTED' } },
      wishes: [{ rank: 1, optionId: 1 }, { rank: 2, optionId: 3 }],
    });

    const res = calculatePreOrientation(baseInput({ students: [repeater, leaver] }));
    const r1 = res.students.find((s) => s.studentId === 1)!;
    const r2 = res.students.find((s) => s.studentId === 2)!;
    expect(r1.status).toBe('EXPECTED_REPEAT');
    expect(r1.placementOutcome).toBe('NOT_DISTRIBUTED');
    expect(r2.status).toBe('EXPECTED_LEAVE');
    expect(r2.placementOutcome).toBe('NOT_DISTRIBUTED');
    expect(res.streams.every((s) => s.totalAdmitted === 0)).toBe(true);
  });

  it('3. missing subject mark or missing general average gives INCOMPLETE, never 0', () => {
    const missingSubject = makeStudent({
      id: 1,
      nameAr: 'ناقص مادة',
      marks: { T1: { MATH: 15, PHYS: null, ARAB: 14, FREN: 14 } },
      storedAverages: { T1: { value: 14, source: 'IMPORTED' } },
    });
    const missingGeneral = makeStudent({
      id: 2,
      nameAr: 'بلا معدل',
      marks: { T1: { MATH: 15, PHYS: 15, ARAB: 14 } }, // FREN missing -> computed incomplete
      storedAverages: {},
    });

    const res = calculatePreOrientation(baseInput({ students: [missingSubject, missingGeneral] }));
    expect(res.students.find((s) => s.studentId === 1)!.status).toBe('INCOMPLETE');
    expect(res.students.find((s) => s.studentId === 2)!.status).toBe('INCOMPLETE');
    expect(res.students.find((s) => s.studentId === 1)!.placementOutcome).toBe('NOT_DISTRIBUTED');
  });

  it('4. never places a student in an unwished stream and partial wish rankings never crash', () => {
    // Stream 1 is full (0 seats), student only wished for Stream 1
    const s1 = makeStudent({
      id: 1,
      nameAr: 'رغبة واحدة',
      wishes: [{ rank: 1, optionId: 1 }],
    });
    const res = calculatePreOrientation(
      baseInput({
        settings: {
          levelStreamRules: { '4AM|': { admissionAverage: 10, maxAge: 16, maxRepeats: 1 } },
          targetStreams: {
            '1': { classes: 0, maxPerClass: 0, reservedSeats: 0 },
            '2': { classes: 2, maxPerClass: 30, reservedSeats: 0 },
          },
        },
        students: [s1],
      }),
    );
    const row = res.students[0]!;
    expect(row.placementOutcome).toBe('WAITING');
    expect(row.placedOptionId).toBeNull();
  });

  it('4b. vocational wishes skipped for candidates; proposed only to EXPECTED_LEAVE, never EXPECTED_REPEAT; maxRepeats=1 & repeatCount=1 -> EXPECTED_LEAVE', () => {
    const candidateWithVocFirst = makeStudent({
      id: 1,
      nameAr: 'مرشح برغبة مهنية أولى',
      storedAverages: { T1: { value: 14, source: 'IMPORTED' } },
      wishes: [
        { rank: 1, optionId: 3 }, // vocational first
        { rank: 2, optionId: 1 }, // stream second
      ],
    });
    const repeaterWithVoc = makeStudent({
      id: 2,
      nameAr: 'معيد',
      repeatCount: 0,
      storedAverages: { T1: { value: 8, source: 'IMPORTED' } },
      wishes: [
        { rank: 1, optionId: 3 },
        { rank: 2, optionId: 4 },
      ],
    });
    const leaverByRepeats = makeStudent({
      id: 3,
      nameAr: 'استنفد الإعادة',
      repeatCount: 1, // maxRepeats = 1, so repeatCount < maxRepeats is false -> EXPECTED_LEAVE
      storedAverages: { T1: { value: 8, source: 'IMPORTED' } },
      wishes: [
        { rank: 1, optionId: 1 },
        { rank: 2, optionId: 4 }, // first vocational wish
        { rank: 3, optionId: 3 },
      ],
    });

    const res = calculatePreOrientation(
      baseInput({ students: [candidateWithVocFirst, repeaterWithVoc, leaverByRepeats] }),
    );

    const r1 = res.students.find((s) => s.studentId === 1)!;
    expect(r1.status).toBe('CANDIDATE');
    expect(r1.proposedOptionId).toBe(1); // skipped vocational wish 3
    expect(r1.placedOptionId).toBe(1);

    const r2 = res.students.find((s) => s.studentId === 2)!;
    expect(r2.status).toBe('EXPECTED_REPEAT');
    expect(r2.proposedOptionId).toBeNull(); // never proposed vocational

    const r3 = res.students.find((s) => s.studentId === 3)!;
    expect(r3.status).toBe('EXPECTED_LEAVE');
    expect(r3.proposedOptionId).toBe(4); // first vocational wish in rank order
  });

  it('5. seats <= 0 gives 0 seats with no error', () => {
    const s1 = makeStudent({ id: 1, nameAr: 'تلميذ' });
    const res = calculatePreOrientation(
      baseInput({
        settings: {
          levelStreamRules: { '4AM|': { admissionAverage: 10, maxAge: 16, maxRepeats: 1 } },
          targetStreams: {
            '1': { classes: 1, maxPerClass: 20, reservedSeats: 25 }, // 20 - 25 = -5 -> 0
            '2': { classes: 1, maxPerClass: 10, reservedSeats: 0 },
          },
        },
        students: [s1],
      }),
    );
    const st1 = res.streams.find((s) => s.optionId === 1)!;
    expect(st1.seats).toBe(0);
    expect(st1.totalAdmitted).toBe(0);
    expect(res.students[0]!.placedOptionId).toBe(2);
  });

  it('6. 4AM repeaters do not reduce 1AS seats', () => {
    const s4am = makeStudent({
      id: 1,
      nameAr: 'تلميذ 4AM',
      levelCode: '4AM',
      sourceStreamCode: null,
      wishes: [{ rank: 1, optionId: 1 }],
    });
    const s1as = makeStudent({
      id: 2,
      nameAr: 'تلميذ 1AS',
      classId: 20,
      classCode: '1AS-ST1',
      levelCode: '1AS',
      sourceStreamCode: 'ST',
      marks: { T1: { MATH: 15, SCI: 15 } },
      storedAverages: { T1: { value: 15, source: 'IMPORTED' } },
      wishes: [{ rank: 1, optionId: 5 }],
    });

    const res = calculatePreOrientation(
      baseInput({
        settings: {
          levelStreamRules: {
            '4AM|': { admissionAverage: 10, maxAge: 16, maxRepeats: 1 },
            '1AS|ST': { admissionAverage: 10, maxAge: 17, maxRepeats: 1 },
          },
          targetStreams: {
            '1': { classes: 1, maxPerClass: 10, reservedSeats: 8 }, // 2 seats for 4AM->1AS
            '5': { classes: 1, maxPerClass: 10, reservedSeats: 0 }, // 10 seats for 1AS->2AS
          },
        },
        students: [s4am, s1as],
      }),
    );

    expect(res.streams.find((s) => s.optionId === 1)!.seats).toBe(2);
    expect(res.streams.find((s) => s.optionId === 5)!.seats).toBe(10);
  });

  it('7. property test: shuffling input.students produces identical placements, proposals, cutoffs, and status counts', () => {
    const students: PreOrientationStudent[] = Array.from({ length: 12 }, (_, idx) => {
      const id = idx + 1;
      return makeStudent({
        id,
        nameAr: `تلميذ ${id}`,
        birthDate: `2010-0${(idx % 9) + 1}-15`,
        marks: {
          T1: {
            MATH: 10 + ((id * 3) % 9),
            PHYS: 11 + ((id * 2) % 8),
            ARAB: 11 + (id % 7),
            FREN: 10 + (id % 6),
          },
        },
        storedAverages: { T1: { value: 11 + (id % 7), source: 'IMPORTED' } },
        wishes: id % 3 === 0 ? [{ rank: 1, optionId: 2 }, { rank: 2, optionId: 1 }] : [{ rank: 1, optionId: 1 }, { rank: 2, optionId: 2 }],
      });
    });

    const baseline = calculatePreOrientation(baseInput({ students }));
    // Deterministic reversed & interleaved permutations
    const reversed = [...students].reverse();
    const interleaved = [...students].sort((a, b) => ((a.id * 7) % 13) - ((b.id * 7) % 13));

    for (const perm of [reversed, interleaved]) {
      const run = calculatePreOrientation(baseInput({ students: perm }));
      expect(run.statusCounts).toEqual(baseline.statusCounts);
      expect(run.streams.map((s) => ({ id: s.optionId, cutoff: s.cutoff, total: s.totalAdmitted }))).toEqual(
        baseline.streams.map((s) => ({ id: s.optionId, cutoff: s.cutoff, total: s.totalAdmitted })),
      );
      const mapBy = (r: typeof baseline) =>
        Object.fromEntries(r.students.map((s) => [s.studentId, { prop: s.proposedOptionId, placed: s.placedOptionId, round: s.placedRound }]));
      expect(mapBy(run)).toEqual(mapBy(baseline));
    }
  });

  it('8. Round 2 never displaces a Round 1 placement', () => {
    // Stream 1 has 1 seat.
    // s1 has proposal for Stream 1 (profile 12.5 >= 12) -> placed in Round 1.
    // s2 has NO_PROPOSAL (profile 11.5 < 12 for Stream 1, profile 10.5 < 11 for Stream 2) -> enters Round 2.
    // Even if s2 had higher general average, Round 1 placement of s1 is frozen!
    const s1 = makeStudent({
      id: 1,
      nameAr: 'مقبول دورة 1',
      marks: { T1: { MATH: 12.5, PHYS: 12.5, ARAB: 10, FREN: 10 } },
      storedAverages: { T1: { value: 12, source: 'IMPORTED' } },
      wishes: [{ rank: 1, optionId: 1 }],
    });
    const s2 = makeStudent({
      id: 2,
      nameAr: 'بلا اقتراح',
      marks: { T1: { MATH: 11.5, PHYS: 11.5, ARAB: 10.5, FREN: 10.5 } },
      storedAverages: { T1: { value: 15, source: 'IMPORTED' } },
      wishes: [{ rank: 1, optionId: 1 }],
    });

    const res = calculatePreOrientation(
      baseInput({
        settings: {
          levelStreamRules: { '4AM|': { admissionAverage: 10, maxAge: 16, maxRepeats: 1 } },
          targetStreams: {
            '1': { classes: 1, maxPerClass: 1, reservedSeats: 0 }, // 1 seat
          },
        },
        students: [s1, s2],
      }),
    );

    expect(res.students.find((s) => s.studentId === 1)!.placedRound).toBe('ROUND_1');
    expect(res.students.find((s) => s.studentId === 1)!.placedOptionId).toBe(1);
    expect(res.students.find((s) => s.studentId === 2)!.placementOutcome).toBe('WAITING');
  });

  it('9. student rules fire only on matching students with whyAr; vocational/out-of-range wish N returns null (no finding)', () => {
    const sMatch = makeStudent({
      id: 1,
      nameAr: 'مطابق',
      marks: { T1: { MATH: 15, PHYS: 15, ARAB: 12, FREN: 12 } },
      wishes: [{ rank: 1, optionId: 1 }],
    });
    const sVoc = makeStudent({
      id: 2,
      nameAr: 'مهني',
      wishes: [{ rank: 1, optionId: 3 }, { rank: 2, optionId: 2 }],
    });

    const rules: ResolvedRule[] = [
      {
        id: 100,
        target: 'STUDENT',
        proposeGroup: true,
        combine: 'AND',
        conditions: [{ metric: { kind: 'WISH_PROFILE', wish: 1 }, min: { value: 14, inclusive: true } }],
        diagnosis: { id: 1, titleAr: 'ملمح علوم قوي', categoryAr: 'التوجيه' },
      },
    ];

    const res = calculatePreOrientation(baseInput({ students: [sMatch, sVoc], rules }));
    expect(res.findings).toHaveLength(1);
    expect(res.findings[0]!.target.id).toBe(1);
    expect(res.findings[0]!.whyAr).toContain('معدل ملمح الرغبة 1');
    expect(res.proposedGroups).toHaveLength(1);
    expect(res.proposedGroups[0]!.studentIds).toEqual([1]);
  });

  it('10. age is computed at YYYY-12-31 reference date, not today', () => {
    const refDate = ageReferenceDateForSchoolYear(2025);
    expect(refDate).toBe('2025-12-31');
    expect(computeAgeAtReferenceDate('2009-12-31', refDate)).toBe(16);
    expect(computeAgeAtReferenceDate('2009-01-01', refDate)).toBe(16);
    expect(computeAgeAtReferenceDate('2008-12-31', refDate)).toBe(17);
  });

  it('11. students without wishes appear as NO_WISHES', () => {
    const s = makeStudent({ id: 1, nameAr: 'بلا رغبات', wishes: [] });
    const res = calculatePreOrientation(baseInput({ students: [s] }));
    expect(res.students[0]!.status).toBe('NO_WISHES');
    expect(res.students[0]!.placementOutcome).toBe('NOT_DISTRIBUTED');
  });

  it('12. PROPOSAL, PLACEMENT, and STATUS overrides follow exact precedence and capacity rules', () => {
    // s1: below threshold for stream 2, gets PROPOSAL override to stream 2 (outside wishes)
    const s1 = makeStudent({
      id: 1,
      nameAr: 'تعديل اقتراح',
      marks: { T1: { MATH: 10, PHYS: 10, ARAB: 10, FREN: 10 } },
      storedAverages: { T1: { value: 11, source: 'IMPORTED' } },
      wishes: [{ rank: 1, optionId: 1 }],
    });
    // s2: PLACEMENT override to stream 1 even when stream 1 has 1 seat and s3 also placed -> overCapacity
    const s2 = makeStudent({
      id: 2,
      nameAr: 'تثبيت قسري',
      wishes: [{ rank: 1, optionId: 2 }],
    });
    const s3 = makeStudent({
      id: 3,
      nameAr: 'تثبيت ثان',
      wishes: [{ rank: 1, optionId: 1 }],
    });
    // s4: EXPECTED_REPEAT promoted by STATUS override -> CANDIDATE
    const s4 = makeStudent({
      id: 4,
      nameAr: 'رفع حالة',
      storedAverages: { T1: { value: 9.5, source: 'IMPORTED' } },
      marks: { T1: { MATH: 13, PHYS: 13, ARAB: 10, FREN: 10 } },
      wishes: [{ rank: 1, optionId: 1 }],
    });
    // s5: INCOMPLETE with STATUS override -> still INCOMPLETE
    const s5 = makeStudent({
      id: 5,
      nameAr: 'ناقص رغم الحالة',
      storedAverages: {},
      marks: { T1: { MATH: 13 } },
      wishes: [{ rank: 1, optionId: 1 }],
    });

    const res = calculatePreOrientation(
      baseInput({
        settings: {
          levelStreamRules: { '4AM|': { admissionAverage: 10, maxAge: 16, maxRepeats: 1 } },
          targetStreams: {
            '1': { classes: 1, maxPerClass: 1, reservedSeats: 0 }, // 1 seat
            '2': { classes: 1, maxPerClass: 5, reservedSeats: 0 },
          },
        },
        students: [s1, s2, s3, s4, s5],
        overrides: [
          { studentId: 1, phase: 'PROPOSAL', optionId: 2, reasonAr: 'توافق الملمح' },
          { studentId: 2, phase: 'PLACEMENT', optionId: 1, reasonAr: 'قرار إداري' },
          { studentId: 3, phase: 'PLACEMENT', optionId: 1, reasonAr: 'قرار إداري 2' },
          { studentId: 4, phase: 'STATUS', optionId: null, reasonAr: 'مراجعة المجلس' },
          { studentId: 5, phase: 'STATUS', optionId: null, reasonAr: 'لا يجب أن يغير الناقص' },
        ],
      }),
    );

    const r1 = res.students.find((s) => s.studentId === 1)!;
    expect(r1.proposedByOverride).toBe(true);
    expect(r1.outsideWishes).toBe(true);
    expect(r1.proposalWhyAr).toContain('خارج الرغبات');
    expect(r1.placedOptionId).toBe(2);

    const st1 = res.streams.find((s) => s.optionId === 1)!;
    expect(st1.overCapacity).toBe(true);
    expect(st1.fixedCount).toBe(2);

    const r4 = res.students.find((s) => s.studentId === 4)!;
    expect(r4.status).toBe('CANDIDATE');
    expect(r4.statusOverridden).toBe(true);

    const r5 = res.students.find((s) => s.studentId === 5)!;
    expect(r5.status).toBe('INCOMPLETE');
  });

  it('13. 0 seats on an enabled unoffered specialty leaves non-overridden students WAITING', () => {
    const s = makeStudent({ id: 1, nameAr: 'شعبة غير متوفرة', wishes: [{ rank: 1, optionId: 1 }] });
    const res = calculatePreOrientation(
      baseInput({
        settings: {
          levelStreamRules: { '4AM|': { admissionAverage: 10, maxAge: 16, maxRepeats: 1 } },
          targetStreams: {
            '1': { classes: 0, maxPerClass: 0, reservedSeats: 0 },
          },
        },
        students: [s],
      }),
    );
    expect(res.students[0]!.placementOutcome).toBe('WAITING');
  });

  it('computes T1T2 station averages and station diff cleanly', () => {
    const s1 = makeStudent({
      id: 1,
      nameAr: 'تلميذ',
      marks: {
        T1: { MATH: 10, PHYS: 10, ARAB: 13, FREN: 13 }, // ST profile = 10 (<12), L profile = 13 (>=11)
        T2: { MATH: 16, PHYS: 16, ARAB: 13, FREN: 13 }, // T1T2 ST profile = 13 (>=12)
      },
      storedAverages: {
        T1: { value: 11.5, source: 'IMPORTED' },
        T2: { value: 14.5, source: 'IMPORTED' },
      },
      wishes: [{ rank: 1, optionId: 1 }, { rank: 2, optionId: 2 }],
    });

    const f1 = calculatePreOrientation(baseInput({ station: 'T1', students: [s1] }));
    const f2 = calculatePreOrientation(baseInput({ station: 'T1T2', students: [s1] }));

    expect(f1.students[0]!.proposedOptionId).toBe(2);
    expect(f2.students[0]!.proposedOptionId).toBe(1);

    const diff = diffPreOrientationStations(f1, f2);
    expect(diff.proposalChangedCount).toBe(1);
    expect(diff.placementChangedCount).toBe(1);
    expect(diff.changes[0]!.studentId).toBe(1);
  });

  it('computes readiness items including blocking and warning items', () => {
    const items = computePreOrientationReadiness({
      totalStudents: 40,
      studentsWithWishes: 38,
      studentsWithoutWishesNames: ['أحمد', 'سارة'],
      studentsWithStationGrades: 40,
      incompleteClasses: [{ classCode: '4AM1', missingSubjectsAr: ['الرياضيات'] }],
      incompleteStudentsCount: 1,
      missingProfilesCount: 0,
      missingSettingsCount: 0,
      zeroSeatStreams: ['جذع مشترك آداب'],
      unofferedWishStreams: [],
      rulesCount: 2,
    });
    expect(items.some((i) => i.level === 'BLOCKING')).toBe(false);
    expect(items.find((i) => i.code === 'MISSING_WISHES')?.level).toBe('WARNING');
    expect(items.find((i) => i.code === 'ZERO_SEAT_STREAMS')?.level).toBe('WARNING');
  });
});
