import { organizationSettingsBodySchema } from '../../schemas/educational-organization';
import type { ResolvedRule } from '../findings';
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
  { code: 'GER', streamCode: 'LE', nameAr: 'الألمانية', orderIndex: 1 },
];

const makeDiag = (id: number, titleAr: string, categoryAr: string) => ({
  id,
  version: 1,
  titleAr,
  categoryAr,
  supports: [],
  supportStudents: [],
  supportCounselors: [],
  requiredProcedures: [],
  directionSheds: [],
});

const FIXTURE_RULES: ResolvedRule[] = [
  {
    id: 1,
    target: 'STUDENT',
    combine: 'AND',
    conditions: [
      {
        metric: { kind: 'PROMOTION_GAP' },
        min: { value: -1, inclusive: true },
        max: { value: 0, inclusive: false },
      },
    ],
    proposeGroup: true,
    diagnosis: makeDiag(1, 'على عتبة الانتقال', 'التحصيل الدراسي'),
  },
  {
    id: 2,
    target: 'LEVEL',
    combine: 'AND',
    conditions: [{ metric: { kind: 'GROUP_SHORTFALL' }, min: { value: 1, inclusive: true } }],
    proposeGroup: false,
    diagnosis: makeDiag(2, 'عجز في الأفواج', 'التنظيم التربوي'),
  },
  {
    id: 3,
    target: 'LEVEL',
    combine: 'AND',
    conditions: [{ metric: { kind: 'AVERAGE_GROUP_SIZE' }, min: { value: 40, inclusive: false } }],
    proposeGroup: false,
    diagnosis: makeDiag(3, 'اكتظاظ متوقع', 'التنظيم التربوي'),
  },
];

export function organizationFixtureMiddle(): OrganizationInput {
  const classes = [
    { id: 1, code: '1AM1', rowKey: '1AM||' },
    { id: 2, code: '1AM2', rowKey: '1AM||' },
    { id: 3, code: '1AM3', rowKey: '1AM||' },
    { id: 4, code: '1AM4', rowKey: '1AM||' },
    { id: 5, code: '2AM1', rowKey: '2AM||' },
    { id: 6, code: '3AM1', rowKey: '3AM||' },
    { id: 7, code: '4AM1', rowKey: '4AM||' },
  ];
  const rows = buildOrganizationRows({
    schoolType: 'MIDDLE',
    levels: MIDDLE_LEVELS,
    streams: [],
    specialties: [],
    classes: classes.map((c) => ({ levelCode: c.rowKey.split('|')[0]!, streamCode: null, specialtyCode: null })),
    offeredSpecialtyCodes: [],
    extraRows: [],
  });

  const students: OrganizationStudentInput[] = [];
  let id = 1;
  // 1AM: 10 repeaters + 22 passers + 2 threshold (9.5) + 0 leave
  for (let i = 0; i < 32; i++) {
    students.push({
      id: id++,
      nameAr: `تلميذ 1AM ${i + 1}`,
      classId: (i % 4) + 1,
      classCode: `1AM${(i % 4) + 1}`,
      rowKey: '1AM||',
      birthDate: '2014-05-01',
      repeatCount: 0,
      status: 'ACTIVE',
      average: i < 20 ? 12 : i < 22 ? 9.5 : 8.5, // 20 pass, 12 repeat -> wait: let's make 32 repeaters so 140+32=172
      subjects: {},
    });
  }
  // Make all 32 in 1AM repeaters, and 2 of them at 9.5 for threshold rule
  for (const s of students) {
    s.average = s.id <= 2 ? 9.5 : 8.5;
  }
  // 2AM: 30 passers
  for (let i = 0; i < 30; i++) {
    students.push({
      id: id++,
      nameAr: `تلميذ 2AM ${i + 1}`,
      classId: 5,
      classCode: '2AM1',
      rowKey: '2AM||',
      birthDate: '2013-05-01',
      repeatCount: 0,
      status: 'ACTIVE',
      average: 12,
      subjects: {},
    });
  }
  // 3AM: 25 passers
  for (let i = 0; i < 25; i++) {
    students.push({
      id: id++,
      nameAr: `تلميذ 3AM ${i + 1}`,
      classId: 6,
      classCode: '3AM1',
      rowKey: '3AM||',
      birthDate: '2012-05-01',
      repeatCount: 0,
      status: 'ACTIVE',
      average: 12.5,
      subjects: {},
    });
  }
  // 4AM: 20 passers
  for (let i = 0; i < 20; i++) {
    students.push({
      id: id++,
      nameAr: `تلميذ 4AM ${i + 1}`,
      classId: 7,
      classCode: '4AM1',
      rowKey: '4AM||',
      birthDate: '2011-05-01',
      repeatCount: 0,
      status: 'ACTIVE',
      average: 13,
      subjects: {},
    });
  }

  return {
    station: 'T1',
    schoolType: 'MIDDLE',
    schoolYearStartYear: 2026,
    rows,
    classes,
    students,
    movements: {},
    lastYearFlows: [],
    settings: organizationSettingsBodySchema.parse({
      general: { defaultMaxPerGroup: 40, minGroupSize: 20, overcrowdingTolerance: 0, rooms: 10 },
      rows: {
        '1AM||': {
          open: true,
          admissionAverage: 10,
          maxAge: 14,
          maxRepeats: 1,
          expectedExamPassRate: null,
          maxPerGroup: null,
          approvedGroups: null,
          expectedIncoming: null,
          expectedOutgoing: null,
        },
        '2AM||': {
          open: true,
          admissionAverage: 10,
          maxAge: 15,
          maxRepeats: 1,
          expectedExamPassRate: null,
          maxPerGroup: null,
          approvedGroups: null,
          expectedIncoming: null,
          expectedOutgoing: null,
        },
        '3AM||': {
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
        '4AM||': {
          open: true,
          admissionAverage: 10,
          maxAge: 17,
          maxRepeats: 1,
          expectedExamPassRate: null,
          maxPerGroup: null,
          approvedGroups: null,
          expectedIncoming: null,
          expectedOutgoing: null,
        },
      },
      feeders: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          nameAr: 'ابتدائية النور',
          registered: 150,
          expectedPass: 140,
          enrolHerePct: 100,
          toST: null,
          toL: null,
        },
      ],
    }),
    overrides: [],
    rules: FIXTURE_RULES,
    subjectNamesAr: {},
  };
}

export function organizationFixtureSecondary(): OrganizationInput {
  const classes = [
    { id: 1, code: '1AS-ST-1', rowKey: '1AS|ST|' },
    { id: 2, code: '1AS-L-1', rowKey: '1AS|L|' },
    { id: 3, code: '2AS-SE-1', rowKey: '2AS|SE|' },
    { id: 4, code: '2AS-TM-CIV-1', rowKey: '2AS|TM|ENG_CIV' },
    { id: 5, code: '3AS-SE-1', rowKey: '3AS|SE|' },
  ];
  const rows = buildOrganizationRows({
    schoolType: 'SECONDARY',
    levels: SECONDARY_LEVELS,
    streams: SECONDARY_STREAMS,
    specialties: SPECIALTIES,
    classes: [
      { levelCode: '1AS', streamCode: 'ST', specialtyCode: null },
      { levelCode: '1AS', streamCode: 'L', specialtyCode: null },
      { levelCode: '2AS', streamCode: 'SE', specialtyCode: null },
      { levelCode: '2AS', streamCode: 'TM', specialtyCode: 'ENG_CIV' },
      { levelCode: '3AS', streamCode: 'SE', specialtyCode: null },
    ],
    offeredSpecialtyCodes: ['ENG_CIV', 'ENG_ELEC', 'GER'],
    extraRows: [],
  });

  const students: OrganizationStudentInput[] = [];
  let id = 1;
  for (let i = 0; i < 40; i++) {
    students.push({
      id: id++,
      nameAr: `تلميذ 1AS ST ${i + 1}`,
      classId: 1,
      classCode: '1AS-ST-1',
      rowKey: '1AS|ST|',
      birthDate: '2010-05-01',
      repeatCount: 0,
      status: 'ACTIVE',
      average: i === 0 ? 9.5 : 13,
      subjects: {},
    });
  }
  for (let i = 0; i < 25; i++) {
    students.push({
      id: id++,
      nameAr: `تلميذ 1AS L ${i + 1}`,
      classId: 2,
      classCode: '1AS-L-1',
      rowKey: '1AS|L|',
      birthDate: '2010-05-01',
      repeatCount: 0,
      status: 'ACTIVE',
      average: 12,
      subjects: {},
    });
  }

  return {
    station: 'T1',
    schoolType: 'SECONDARY',
    schoolYearStartYear: 2026,
    rows,
    classes,
    students,
    movements: {},
    lastYearFlows: [],
    settings: organizationSettingsBodySchema.parse({
      general: { defaultMaxPerGroup: 40, minGroupSize: 20, overcrowdingTolerance: 0, rooms: 12 },
      rows: Object.fromEntries(
        rows.map((r) => [
          r.key,
          {
            open: true,
            admissionAverage: 10,
            maxAge: 19,
            maxRepeats: 1,
            expectedExamPassRate: null,
            maxPerGroup: null,
            approvedGroups: null,
            expectedIncoming: null,
            expectedOutgoing: null,
          },
        ]),
      ),
      feeders: [
        {
          id: '22222222-2222-4222-8222-222222222222',
          nameAr: 'متوسطة الأمل',
          registered: 120,
          expectedPass: 100,
          enrolHerePct: null,
          toST: 60,
          toL: 30,
        },
      ],
      flows: {
        '1AS|ST|': {
          '2AS|SE|': 50,
          '2AS|M|': 20,
          '2AS|GE|': 10,
          '2AS|TM|ENG_CIV': 10,
          '2AS|TM|ENG_ELEC': 10,
        },
        '1AS|L|': {
          '2AS|LP|': 60,
          '2AS|LE|GER': 40,
        },
      },
    }),
    overrides: [],
    rules: FIXTURE_RULES,
    subjectNamesAr: {},
  };
}
