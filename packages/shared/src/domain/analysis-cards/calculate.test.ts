import { describe, expect, it } from 'vitest';
import type { CardComputeInput } from '../../schemas/analysis-cards';
import type { Finding, RuleTarget } from '../findings';
import { CARD_PART_PRODUCERS, calculateAnalysisCards } from './calculate';

const finding = (kind: RuleTarget, id: number): Finding => ({
  target: { kind, id, labelAr: `${kind}${id}` },
  ruleId: 1,
  diagnosis: {
    id: 100,
    version: 1,
    titleAr: 'تشخيص',
    categoryAr: 'cat',
    supports: [],
    supportStudents: [],
    supportCounselors: [],
    requiredProcedures: [],
    directionSheds: [],
  },
  values: [],
  whyAr: 'why',
});

const input: CardComputeInput = {
  subjectNamesAr: { MATH: 'الرياضيات', PHY: 'الفيزياء' },
  classes: [
    {
      id: 7,
      label: '1 علوم 1',
      levelId: 10,
      levelLabel: 'الأولى ثانوي',
      streamId: 5,
      streamLabel: 'علوم',
      isSecondary: true,
    },
    {
      id: 8,
      label: '1 علوم 2',
      levelId: 10,
      levelLabel: 'الأولى ثانوي',
      streamId: 5,
      streamLabel: 'علوم',
      isSecondary: true,
    },
  ],
  students: [
    {
      id: 1,
      nameAr: 'أحمد',
      classId: 7,
      marksByTerm: { T1: { MATH: 12, PHY: 8 }, T2: { MATH: 14, PHY: 9 }, T3: { MATH: 15, PHY: 10 } },
    },
    {
      id: 2,
      nameAr: 'سارة',
      classId: 8,
      marksByTerm: { T1: { MATH: 17, PHY: 15 }, T2: { MATH: 16, PHY: 14 }, T3: { MATH: 18, PHY: 16 } },
    },
  ],
  findings: [finding('STUDENT', 1), finding('CLASS', 7), finding('LEVEL', 10), finding('STREAM', 5)],
};

const NOW = '2026-11-18T10:00:00.000Z';
const keys = (c?: { parts: { key: string }[] }) => c?.parts.map((p) => p.key);

describe('calculateAnalysisCards', () => {
  const ds = calculateAnalysisCards(input, NOW);

  it('registers producers in order', () => {
    expect(CARD_PART_PRODUCERS.map((p) => p.key)).toEqual([
      'CASEWORK_SUMMARY',
      'GRADES',
      'PAST_SCHOOLING',
      'TERM_RESULTS',
      'ORIENTATION',
      'PROGRESSIVE',
      'EDUCATIONAL_ORGANIZATION',
    ]);
  });

  it('sets computedAt to the passed-in now', () => {
    expect(ds.computedAt).toBe(NOW);
  });

  it('merges all parts on a class, sorted by order', () => {
    expect(keys(ds.classes[7])).toEqual(['CASEWORK_SUMMARY', 'GRADES', 'PAST_SCHOOLING']);
    expect(ds.classes[7]?.label).toBe('1 علوم 1');
    expect(keys(ds.classes[8])).toEqual(['CASEWORK_SUMMARY', 'GRADES']);
  });

  it('subject cards have CASEWORK_SUMMARY and GRADES and use subjectNamesAr labels', () => {
    expect(keys(ds.subjects.MATH)).toEqual(['CASEWORK_SUMMARY', 'GRADES']);
    expect(ds.subjects.MATH?.label).toBe('الرياضيات');
  });

  it('keys levels and streams by id with labels from classes', () => {
    expect(Object.keys(ds.levels)).toEqual(['10']);
    expect(ds.levels[10]?.label).toBe('الأولى ثانوي');
    expect(keys(ds.levels[10])).toEqual(['CASEWORK_SUMMARY', 'GRADES', 'PAST_SCHOOLING']);
    expect(Object.keys(ds.streams)).toEqual(['5']);
    expect(ds.streams[5]?.label).toBe('علوم');
    expect(keys(ds.streams[5])).toEqual(['CASEWORK_SUMMARY', 'GRADES', 'PAST_SCHOOLING']);
  });

  it('labels students by nameAr and establishment by constant', () => {
    expect(ds.students[1]?.label).toBe('أحمد');
    expect(keys(ds.students[1])).toEqual(['CASEWORK_SUMMARY', 'GRADES', 'PAST_SCHOOLING']);
    expect(keys(ds.students[2])).toEqual(['CASEWORK_SUMMARY', 'GRADES']);
    expect(ds.establishment.label).toBe('المؤسسة');
    expect(ds.establishment.parts.length).toBeGreaterThan(0);
  });
});
