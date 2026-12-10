import { describe, expect, it } from 'vitest';
import { organizationSettingsBodySchema } from '../../schemas/educational-organization';
import { resolveDefaults } from './defaults';
import { projectOrganization } from './project';
import { buildOrganizationRows } from './rows';
import type { OrganizationInput, OrganizationStudentInput } from './types';

const MIDDLE_LEVELS = [
  { code: '1AM', orderIndex: 1, nameAr: 'الأولى متوسط' },
  { code: '2AM', orderIndex: 2, nameAr: 'الثانية متوسط' },
  { code: '3AM', orderIndex: 3, nameAr: 'الثالثة متوسط' },
  { code: '4AM', orderIndex: 4, nameAr: 'الرابعة متوسط' },
];

const SECONDARY_LEVELS = [
  { code: '1AS', orderIndex: 1, nameAr: 'الأولى ثانوي' },
  { code: '2AS', orderIndex: 2, nameAr: 'الثانية ثانوي' },
  { code: '3AS', orderIndex: 3, nameAr: 'الثالثة ثانوي' },
];
const SECONDARY_STREAMS = [
  { code: 'ST', nameAr: 'جذع مشترك علوم وتكنولوجيا' },
  { code: 'L', nameAr: 'جذع مشترك آداب' },
  { code: 'SE', nameAr: 'علوم تجريبية' },
  { code: 'M', nameAr: 'رياضيات' },
  { code: 'GE', nameAr: 'تسيير واقتصاد' },
  { code: 'LP', nameAr: 'آداب وفلسفة' },
  { code: 'TM', nameAr: 'تقني رياضي' },
  { code: 'LE', nameAr: 'لغات أجنبية' },
];
const SPECIALTIES = [
  { code: 'ENG_CIV', streamCode: 'TM', nameAr: 'هندسة مدنية', orderIndex: 1 },
  { code: 'ENG_ELEC', streamCode: 'TM', nameAr: 'هندسة كهربائية', orderIndex: 2 },
];

function makeStudent(
  id: number,
  rowKey: string,
  classId: number,
  classCode: string,
  average: number | null,
  overrides: Partial<OrganizationStudentInput> = {},
): OrganizationStudentInput {
  return {
    id,
    nameAr: `تلميذ ${id}`,
    classId,
    classCode,
    rowKey,
    birthDate: '2010-05-01',
    repeatCount: 0,
    status: 'ACTIVE',
    average,
    subjects: {},
    ...overrides,
  };
}

function baseSecondaryInput(overrides: Partial<OrganizationInput> = {}): OrganizationInput {
  const rows = buildOrganizationRows({
    schoolType: 'SECONDARY',
    levels: SECONDARY_LEVELS,
    streams: SECONDARY_STREAMS,
    specialties: SPECIALTIES,
    classes: [],
    offeredSpecialtyCodes: ['ENG_CIV', 'ENG_ELEC'],
    extraRows: [],
  });
  return {
    station: 'T1',
    schoolType: 'SECONDARY',
    schoolYearStartYear: 2026,
    rows,
    classes: [],
    students: [],
    movements: {},
    lastYearFlows: [],
    settings: organizationSettingsBodySchema.parse({ general: {} }),
    overrides: [],
    rules: [],
    subjectNamesAr: {},
    ...overrides,
  };
}

function baseMiddleInput(overrides: Partial<OrganizationInput> = {}): OrganizationInput {
  const rows = buildOrganizationRows({
    schoolType: 'MIDDLE',
    levels: MIDDLE_LEVELS,
    streams: [],
    specialties: [],
    classes: [],
    offeredSpecialtyCodes: [],
    extraRows: [],
  });
  return {
    station: 'T1',
    schoolType: 'MIDDLE',
    schoolYearStartYear: 2026,
    rows,
    classes: [],
    students: [],
    movements: {},
    lastYearFlows: [],
    settings: organizationSettingsBodySchema.parse({ general: {} }),
    overrides: [],
    rules: [],
    subjectNamesAr: {},
    ...overrides,
  };
}

describe('projectOrganization', () => {
  it('passers of 1AS ST reach 2AS targets (defect 1), each gets its own rate (defect 2), flows sum to passers (defect 3)', () => {
    const students = Array.from({ length: 150 }, (_, i) =>
      makeStudent(i + 1, '1AS|ST|', 1, '1AS-ST-1', 12),
    );
    const input = baseSecondaryInput({
      classes: [{ id: 1, code: '1AS-ST-1', rowKey: '1AS|ST|' }],
      students,
      settings: organizationSettingsBodySchema.parse({
        general: {},
        flows: {
          '1AS|ST|': {
            '2AS|SE|': 60,
            '2AS|M|': 20,
            '2AS|GE|': 8.6,
            '2AS|TM|ENG_CIV': 6.4,
            '2AS|TM|ENG_ELEC': 5,
          },
        },
      }),
    });

    const res = projectOrganization(input, resolveDefaults(input));
    expect(res.counts['2AS|SE|']!.fromBelow).toBe(90);
    expect(res.counts['2AS|M|']!.fromBelow).toBe(30);
    expect(res.counts['2AS|GE|']!.fromBelow).toBe(13);
    expect(res.counts['2AS|TM|ENG_CIV']!.fromBelow + res.counts['2AS|TM|ENG_ELEC']!.fromBelow).toBe(
      17,
    );

    const flow1AS = res.flows.find((f) => f.from === '1AS|ST|')!;
    expect(flow1AS.passers).toBe(150);
    expect(flow1AS.to.reduce((s, t) => s + t.count, 0)).toBe(150);
  });

  it('row headcount = repeat + fromBelow + arrivals - transfersOut (defect 4)', () => {
    const students = [
      makeStudent(1, '2AM||', 2, '2AM-1', 8.5), // REPEAT
      makeStudent(2, '2AM||', 2, '2AM-1', 12), // PASS
      makeStudent(3, '1AM||', 1, '1AM-1', 13), // PASS -> 2AM fromBelow
    ];
    const input = baseMiddleInput({
      classes: [
        { id: 1, code: '1AM-1', rowKey: '1AM||' },
        { id: 2, code: '2AM-1', rowKey: '2AM||' },
      ],
      students,
      movements: { '2AM||': { arrivals: 4, transfersOut: 1 } },
      settings: organizationSettingsBodySchema.parse({
        general: {},
        rows: {
          '2AM||': {
            open: true,
            admissionAverage: 10,
            maxAge: 16,
            maxRepeats: 1,
            expectedExamPassRate: null,
            maxPerGroup: null,
            approvedGroups: null,
            expectedIncoming: null,
            expectedOutgoing: null,
          },
        },
      }),
    });

    const res = projectOrganization(input, resolveDefaults(input));
    const c2 = res.counts['2AM||']!;
    expect(c2.repeat).toBe(1);
    expect(c2.fromBelow).toBe(1);
    expect(c2.arrivals).toBe(4);
    expect(c2.transfersOut).toBe(1);
    expect(c2.headcount).toBe(1 + 1 + 4 - 1);
  });

  it('entry level receives feeder passers in middle (defect 5)', () => {
    const input = baseMiddleInput({
      settings: organizationSettingsBodySchema.parse({
        general: {},
        feeders: [
          {
            id: '11111111-1111-4111-8111-111111111111',
            nameAr: 'ابتدائية 1',
            registered: 100,
            expectedPass: 100,
            enrolHerePct: 80,
            toST: null,
            toL: null,
          },
          {
            id: '22222222-2222-4222-8222-222222222222',
            nameAr: 'ابتدائية 2',
            registered: 60,
            expectedPass: 60,
            enrolHerePct: null,
            toST: null,
            toL: null,
          },
        ],
      }),
    });

    const res = projectOrganization(input, resolveDefaults(input));
    expect(res.counts['1AM||']!.fromBelow).toBe(140);
  });

  it('secondary feeders: toST 120 and toL 45 land in 1AS ST and L', () => {
    const input = baseSecondaryInput({
      settings: organizationSettingsBodySchema.parse({
        general: {},
        feeders: [
          {
            id: '11111111-1111-4111-8111-111111111111',
            nameAr: 'متوسطة 1',
            registered: 200,
            expectedPass: 180,
            enrolHerePct: null,
            toST: 120,
            toL: 45,
          },
        ],
      }),
    });

    const res = projectOrganization(input, resolveDefaults(input));
    expect(res.counts['1AS|ST|']!.fromBelow).toBe(120);
    expect(res.counts['1AS|L|']!.fromBelow).toBe(45);
  });

  it('a 4AM pass leaves with a pass and adds to no row', () => {
    const input = baseMiddleInput({
      classes: [{ id: 1, code: '4AM-1', rowKey: '4AM||' }],
      students: [makeStudent(1, '4AM||', 1, '4AM-1', 14)],
    });

    const res = projectOrganization(input, resolveDefaults(input));
    expect(res.counts['4AM||']!.leavingWithPass).toBe(1);
    expect(res.counts['4AM||']!.pass).toBe(1);
  });

  it('3AS with expectedExamPassRate 60 uses applyExamPassRate', () => {
    const students = [
      ...Array.from({ length: 50 }, (_, i) => makeStudent(i + 1, '3AS|SE|', 1, '3AS-SE-1', 12)),
      ...Array.from({ length: 30 }, (_, i) =>
        makeStudent(i + 51, '3AS|SE|', 1, '3AS-SE-1', 8.5, { birthDate: '2010-01-01', repeatCount: 0 }),
      ),
      ...Array.from({ length: 20 }, (_, i) =>
        makeStudent(i + 81, '3AS|SE|', 1, '3AS-SE-1', 8.5, { repeatCount: 2 }),
      ),
    ];
    const input = baseSecondaryInput({
      classes: [{ id: 1, code: '3AS-SE-1', rowKey: '3AS|SE|' }],
      students,
      settings: organizationSettingsBodySchema.parse({
        general: {},
        rows: {
          '3AS|SE|': {
            open: true,
            admissionAverage: 10,
            maxAge: 20,
            maxRepeats: 1,
            expectedExamPassRate: 60,
            maxPerGroup: null,
            approvedGroups: null,
            expectedIncoming: null,
            expectedOutgoing: null,
          },
        },
      }),
    });

    const res = projectOrganization(input, resolveDefaults(input));
    expect(res.counts['3AS|SE|']!.pass).toBe(60);
    expect(res.counts['3AS|SE|']!.repeat).toBe(24);
    expect(res.counts['3AS|SE|']!.leave).toBe(16);
    expect(res.counts['3AS|SE|']!.leavingWithPass).toBe(60);
  });

  it('unknown students are spread with their own class shares, registered unchanged, and show as UNKNOWN in students', () => {
    const students = [
      // Class 1: 2 pass, 0 repeat, 0 leave, 2 unknown -> spread gives +2 pass
      makeStudent(1, '1AM||', 1, '1AM-1', 12),
      makeStudent(2, '1AM||', 1, '1AM-1', 12),
      makeStudent(3, '1AM||', 1, '1AM-1', null),
      makeStudent(4, '1AM||', 1, '1AM-1', null),
      // Class 2: 0 pass, 2 repeat, 0 leave, 2 unknown -> spread gives +2 repeat
      makeStudent(5, '1AM||', 2, '1AM-2', 8),
      makeStudent(6, '1AM||', 2, '1AM-2', 8),
      makeStudent(7, '1AM||', 2, '1AM-2', null),
      makeStudent(8, '1AM||', 2, '1AM-2', null),
    ];
    const input = baseMiddleInput({
      classes: [
        { id: 1, code: '1AM-1', rowKey: '1AM||' },
        { id: 2, code: '1AM-2', rowKey: '1AM||' },
      ],
      students,
      settings: organizationSettingsBodySchema.parse({
        general: {},
        rows: {
          '1AM||': {
            open: true,
            admissionAverage: 10,
            maxAge: 20,
            maxRepeats: 1,
            expectedExamPassRate: null,
            maxPerGroup: null,
            approvedGroups: null,
            expectedIncoming: null,
            expectedOutgoing: null,
          },
        },
      }),
    });

    const res = projectOrganization(input, resolveDefaults(input));
    expect(res.counts['1AM||']!.registered).toBe(8);
    expect(res.counts['1AM||']!.unknown).toBe(4);
    expect(res.counts['1AM||']!.pass).toBe(4);
    expect(res.counts['1AM||']!.repeat).toBe(4);
    expect(res.students.filter((s) => s.status === 'UNKNOWN')).toHaveLength(4);
  });

  it('TRANSFERRED and REMOVED students are excluded from registered', () => {
    const input = baseMiddleInput({
      classes: [{ id: 1, code: '1AM-1', rowKey: '1AM||' }],
      students: [
        makeStudent(1, '1AM||', 1, '1AM-1', 12, { status: 'ACTIVE' }),
        makeStudent(2, '1AM||', 1, '1AM-1', 12, { status: 'TRANSFERRED' }),
        makeStudent(3, '1AM||', 1, '1AM-1', 12, { status: 'REMOVED' }),
      ],
    });

    const res = projectOrganization(input, resolveDefaults(input));
    expect(res.counts['1AM||']!.registered).toBe(1);
    expect(res.students).toHaveLength(1);
  });

  it('a STUDENT_STATUS override moves the student and his count', () => {
    const input = baseMiddleInput({
      classes: [{ id: 1, code: '1AM-1', rowKey: '1AM||' }],
      students: [makeStudent(1, '1AM||', 1, '1AM-1', 8)],
      overrides: [
        {
          kind: 'STUDENT_STATUS',
          station: 'T1',
          studentId: 1,
          status: 'PASS',
          reasonAr: 'استدراك',
        },
      ],
    });

    const res = projectOrganization(input, resolveDefaults(input));
    expect(res.students[0]!.status).toBe('PASS');
    expect(res.students[0]!.statusOverridden).toBe(true);
    expect(res.counts['1AM||']!.pass).toBe(1);
    expect(res.counts['2AM||']!.fromBelow).toBe(1);
  });

  it('a closed target row gets 0, and its rate is not redistributed', () => {
    const students = Array.from({ length: 100 }, (_, i) =>
      makeStudent(i + 1, '1AS|ST|', 1, '1AS-ST-1', 12),
    );
    const input = baseSecondaryInput({
      classes: [{ id: 1, code: '1AS-ST-1', rowKey: '1AS|ST|' }],
      students,
      settings: organizationSettingsBodySchema.parse({
        general: {},
        rows: {
          '2AS|M|': {
            open: false,
            admissionAverage: null,
            maxAge: null,
            maxRepeats: null,
            expectedExamPassRate: null,
            maxPerGroup: null,
            approvedGroups: null,
            expectedIncoming: null,
            expectedOutgoing: null,
          },
        },
        flows: {
          '1AS|ST|': {
            '2AS|SE|': 70,
            '2AS|M|': 30,
          },
        },
      }),
    });

    const res = projectOrganization(input, resolveDefaults(input));
    expect(res.counts['2AS|SE|']!.fromBelow).toBe(70);
    expect(res.counts['2AS|M|']!.fromBelow).toBe(0);
    expect(res.counts['2AS|M|']!.headcount).toBe(0);
  });
});
