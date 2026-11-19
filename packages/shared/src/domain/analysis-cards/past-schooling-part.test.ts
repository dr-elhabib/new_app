import { describe, expect, it } from 'vitest';
import type { CardComputeInput, PastSchoolingPartData } from '../../schemas/analysis-cards';
import type { Finding, RuleTarget } from '../past-schooling/calculate';
import { pastSchoolingPart } from './past-schooling-part';

const finding = (kind: RuleTarget, id: number, diagnosisId: number, whyAr: string): Finding => ({
  target: { kind, id, labelAr: `${kind}${id}` },
  ruleId: 1,
  diagnosis: {
    id: diagnosisId,
    version: 1,
    titleAr: `تشخيص ${diagnosisId}`,
    categoryAr: 'cat',
    supports: [],
    supportStudents: [],
    supportCounselors: [],
    requiredProcedures: [],
    directionSheds: [],
  },
  values: [],
  whyAr,
});

const findings: Finding[] = [
  finding('STUDENT', 1, 100, 'w1'),
  finding('STUDENT', 1, 100, 'w2'), // same diagnosis -> count 1
  finding('STUDENT', 2, 100, 'w3'),
  finding('STUDENT', 2, 200, 'w4'), // different -> count 2
  finding('CLASS', 7, 100, 'w5'),
  finding('LEVEL', 10, 200, 'w6'),
  finding('STREAM', 5, 300, 'w7'),
  finding('SUBJECT', 1, 100, 'ignored-subject'),
  finding('PROFESSOR', 1, 100, 'ignored-prof'),
];

const input: CardComputeInput = {
  subjectNamesAr: {},
  classes: [],
  students: [],
  findings,
};

const data = (p: { data: unknown } | undefined) => p?.data as PastSchoolingPartData;

describe('pastSchoolingPart', () => {
  const out = pastSchoolingPart.produce(input);

  it('declares metadata', () => {
    expect(pastSchoolingPart.key).toBe('PAST_SCHOOLING');
    expect(pastSchoolingPart.order).toBe(2);
    expect(pastSchoolingPart.scopes).toEqual([
      'STUDENT',
      'CLASS',
      'LEVEL',
      'SPECIALTY',
      'ESTABLISHMENT',
    ]);
  });

  it('builds parts with key/title/order', () => {
    const p = out.students?.[1];
    expect(p?.key).toBe('PAST_SCHOOLING');
    expect(p?.titleAr).toBe(pastSchoolingPart.titleAr);
    expect(p?.order).toBe(2);
  });

  it('buckets student findings; same diagnosis counts once', () => {
    expect(data(out.students?.[1])).toEqual({
      findings: [
        { diagnosisTitleAr: 'تشخيص 100', whyAr: 'w1' },
        { diagnosisTitleAr: 'تشخيص 100', whyAr: 'w2' },
      ],
      diagnosisCount: 1,
    });
  });

  it('counts two different diagnoses as 2', () => {
    const d = data(out.students?.[2]);
    expect(d.findings).toHaveLength(2);
    expect(d.diagnosisCount).toBe(2);
  });

  it('maps CLASS, LEVEL and STREAM (to specialties) by numeric id', () => {
    expect(data(out.classes?.[7])).toEqual({
      findings: [{ diagnosisTitleAr: 'تشخيص 100', whyAr: 'w5' }],
      diagnosisCount: 1,
    });
    expect(data(out.levels?.[10]).findings).toEqual([
      { diagnosisTitleAr: 'تشخيص 200', whyAr: 'w6' },
    ]);
    expect(data(out.specialties?.[5]).findings).toEqual([
      { diagnosisTitleAr: 'تشخيص 300', whyAr: 'w7' },
    ]);
  });

  it('emits no subjects entry and no entry for SUBJECT/PROFESSOR targets', () => {
    expect(out.subjects).toBeUndefined();
    expect(Object.keys(out.students ?? {})).toEqual(['1', '2']);
    expect(Object.keys(out.classes ?? {})).toEqual(['7']);
    expect(Object.keys(out.levels ?? {})).toEqual(['10']);
    expect(Object.keys(out.specialties ?? {})).toEqual(['5']);
  });

  it('establishment aggregates all findings', () => {
    const d = data(out.establishment);
    expect(d.findings).toHaveLength(9);
    expect(d.diagnosisCount).toBe(3);
  });
});
