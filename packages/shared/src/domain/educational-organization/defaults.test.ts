import { describe, expect, it } from 'vitest';
import { organizationSettingsBodySchema } from '../../schemas/educational-organization';
import { resolveDefaults } from './defaults';
import { buildOrganizationRows } from './rows';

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
];

describe('resolveDefaults', () => {
  const secRows = buildOrganizationRows({
    schoolType: 'SECONDARY',
    levels: SECONDARY_LEVELS,
    streams: SECONDARY_STREAMS,
    specialties: SPECIALTIES,
    classes: [
      { levelCode: '1AS', streamCode: 'ST', specialtyCode: null },
      { levelCode: '1AS', streamCode: 'ST', specialtyCode: null },
    ],
    offeredSpecialtyCodes: ['ENG_CIV'],
    extraRows: [],
  });

  it('a row with no typed values inherits general max 40, admission 10, maxRepeats 1, approved = current groups counted from classes', () => {
    const defaults = resolveDefaults({
      rows: secRows,
      classes: [
        { id: 1, code: '1AS-ST-1', rowKey: '1AS|ST|' },
        { id: 2, code: '1AS-ST-2', rowKey: '1AS|ST|' },
      ],
      students: [],
      movements: {},
      lastYearFlows: [],
      settings: organizationSettingsBodySchema.parse({ general: {} }),
    });

    const row = defaults.rows['1AS|ST|']!;
    expect(row.open).toBe(true);
    expect(row.maxPerGroup).toBe(40);
    expect(row.admissionAverage).toBe(10);
    expect(row.maxAge).toBeNull();
    expect(row.maxRepeats).toBe(1);
    expect(row.currentGroups).toBe(2);
    expect(row.approvedGroups).toBe(2);
    expect(row.sources.maxPerGroup).toBe('DEFAULT_GENERAL');
    expect(row.sources.admissionAverage).toBe('DEFAULT_GENERAL');
    expect(row.sources.maxRepeats).toBe('DEFAULT_GENERAL');
    expect(row.sources.approvedGroups).toBe('DEFAULT_CLASSES');
  });

  it('typed values win and are MANUAL', () => {
    const defaults = resolveDefaults({
      rows: secRows,
      classes: [{ id: 1, code: '1AS-ST-1', rowKey: '1AS|ST|' }],
      students: [],
      movements: {},
      lastYearFlows: [],
      settings: organizationSettingsBodySchema.parse({
        general: { defaultMaxPerGroup: 40 },
        rows: {
          '1AS|ST|': {
            open: true,
            admissionAverage: 9.5,
            maxAge: 17,
            maxRepeats: 2,
            expectedExamPassRate: null,
            maxPerGroup: 35,
            approvedGroups: 3,
            expectedIncoming: 4,
            expectedOutgoing: 1,
          },
        },
      }),
    });

    const row = defaults.rows['1AS|ST|']!;
    expect(row.admissionAverage).toBe(9.5);
    expect(row.maxAge).toBe(17);
    expect(row.maxRepeats).toBe(2);
    expect(row.maxPerGroup).toBe(35);
    expect(row.approvedGroups).toBe(3);
    expect(row.expectedIncoming).toBe(4);
    expect(row.expectedOutgoing).toBe(1);
    expect(row.sources.admissionAverage).toBe('MANUAL');
    expect(row.sources.maxRepeats).toBe('MANUAL');
    expect(row.sources.maxPerGroup).toBe('MANUAL');
    expect(row.sources.approvedGroups).toBe('MANUAL');
    expect(row.sources.expectedIncoming).toBe('MANUAL');
    expect(row.sources.expectedOutgoing).toBe('MANUAL');
  });

  it('expectedIncoming/outgoing default to this year movements', () => {
    const defaults = resolveDefaults({
      rows: secRows,
      classes: [],
      students: [],
      movements: { '1AS|ST|': { arrivals: 5, transfersOut: 2 } },
      lastYearFlows: [],
      settings: organizationSettingsBodySchema.parse({ general: {} }),
    });

    const row = defaults.rows['1AS|ST|']!;
    expect(row.expectedIncoming).toBe(5);
    expect(row.expectedOutgoing).toBe(2);
    expect(row.sources.expectedIncoming).toBe('DEFAULT_ENROLLMENTS');
    expect(row.sources.expectedOutgoing).toBe('DEFAULT_ENROLLMENTS');
  });

  it('last-year flows 84/28/16/12 of 140 give 60.0/20.0/11.4/8.6 with historyCount 84, historyTotal 140', () => {
    const defaults = resolveDefaults({
      rows: secRows,
      classes: [],
      students: [],
      movements: {},
      lastYearFlows: [
        { from: '1AS|ST|', to: '2AS|SE|', count: 84 },
        { from: '1AS|ST|', to: '2AS|M|', count: 28 },
        { from: '1AS|ST|', to: '2AS|TM|ENG_CIV', count: 16 },
        { from: '1AS|ST|', to: '2AS|GE|', count: 12 },
      ],
      settings: organizationSettingsBodySchema.parse({ general: {} }),
    });

    const flows = defaults.flows['1AS|ST|']!;
    expect(flows.find((f) => f.to === '2AS|SE|')).toEqual({
      to: '2AS|SE|',
      ratePct: 60.0,
      source: 'DEFAULT_LAST_YEAR_FLOW',
      historyCount: 84,
      historyTotal: 140,
    });
    expect(flows.find((f) => f.to === '2AS|M|')?.ratePct).toBe(20.0);
    expect(flows.find((f) => f.to === '2AS|TM|ENG_CIV')?.ratePct).toBe(11.4);
    expect(flows.find((f) => f.to === '2AS|GE|')?.ratePct).toBe(8.6);
  });

  it('no history and no typed rate gives null with source NONE', () => {
    const defaults = resolveDefaults({
      rows: secRows,
      classes: [],
      students: [],
      movements: {},
      lastYearFlows: [],
      settings: organizationSettingsBodySchema.parse({ general: {} }),
    });

    const flows = defaults.flows['1AS|ST|']!;
    expect(flows.every((f) => f.ratePct === null && f.source === 'NONE')).toBe(true);
  });

  it('2AS -> 3AS defaults to 100 to the same row', () => {
    const defaults = resolveDefaults({
      rows: secRows,
      classes: [],
      students: [],
      movements: {},
      lastYearFlows: [],
      settings: organizationSettingsBodySchema.parse({ general: {} }),
    });

    expect(defaults.flows['2AS|SE|']).toEqual([
      {
        to: '3AS|SE|',
        ratePct: 100,
        source: 'DEFAULT_GENERAL',
        historyCount: 0,
        historyTotal: 0,
      },
    ]);
  });

  it('a last-year flow to a row that no longer exists is ignored', () => {
    const defaults = resolveDefaults({
      rows: secRows,
      classes: [],
      students: [],
      movements: {},
      lastYearFlows: [
        { from: '1AS|ST|', to: '2AS|SE|', count: 100 },
        { from: '1AS|ST|', to: '2AS|TM|ENG_MECH', count: 50 },
      ],
      settings: organizationSettingsBodySchema.parse({ general: {} }),
    });

    const flows = defaults.flows['1AS|ST|']!;
    expect(flows.find((f) => f.to === '2AS|SE|')).toEqual({
      to: '2AS|SE|',
      ratePct: 100,
      source: 'DEFAULT_LAST_YEAR_FLOW',
      historyCount: 100,
      historyTotal: 100,
    });
  });
});
