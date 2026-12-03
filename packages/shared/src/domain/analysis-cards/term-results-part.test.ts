import { describe, expect, it } from 'vitest';
import type { CardComputeInput, TermResultsPartData } from '../../schemas/analysis-cards';
import { calculateTermAnalysis } from '../term-analysis/calculate';
import type { TermAnalysisInput, TermKey } from '../term-analysis/types';
import { termResultsPart } from './term-results-part';

/** One 4AM class and one secondary stream class; marks MATH only. */
function termInput(term: TermKey): TermAnalysisInput {
  return {
    term,
    subjectNamesAr: { MATH: 'الرياضيات' },
    classes: [
      { id: 1, code: '4AM1', levelCode: '4AM', streamCode: null },
      { id: 2, code: '2AS-SE1', levelCode: '2AS', streamCode: 'SE' },
    ],
    curriculum: { '4AM|': [{ code: 'MATH', coefficient: 1 }], '2AS|SE': [{ code: 'MATH', coefficient: 1 }] },
    students: [
      { id: 7, nameAr: 'أحمد', classId: 1, sex: 'M', repeating: false, marks: { T1: { MATH: 8.5 }, T2: { MATH: 11 } }, storedAverages: {} },
      { id: 8, nameAr: 'سارة', classId: 2, sex: 'F', repeating: false, marks: { T1: { MATH: 14 }, T2: { MATH: 13 } }, storedAverages: {} },
    ],
    professorClasses: [],
  };
}

function cardInput(terms: TermKey[]): CardComputeInput {
  return {
    subjectNamesAr: { MATH: 'الرياضيات' },
    classes: [
      { id: 1, label: '4 م 1', levelId: 10, levelLabel: 'رابعة متوسط', specialtyId: null, specialtyLabel: null, isSecondary: false },
      { id: 2, label: '2 ث ع ت 1', levelId: 20, levelLabel: 'ثانية ثانوي', specialtyId: 5, specialtyLabel: 'علوم تجريبية', isSecondary: true },
    ],
    students: [
      { id: 7, nameAr: 'أحمد', classId: 1, marksByTerm: { T1: {}, T2: {}, T3: {} } },
      { id: 8, nameAr: 'سارة', classId: 2, marksByTerm: { T1: {}, T2: {}, T3: {} } },
    ],
    findings: [],
    termResults: Object.fromEntries(terms.map((t) => [t, calculateTermAnalysis(termInput(t), [])])),
  };
}

const rows = (part: { data: unknown } | undefined) => (part?.data as TermResultsPartData | undefined)?.rows;

describe('TERM_RESULTS card part', () => {
  it('declares all six scopes and order 3', () => {
    expect(termResultsPart.key).toBe('TERM_RESULTS');
    expect(termResultsPart.order).toBe(3);
    expect(termResultsPart.scopes).toEqual(['STUDENT', 'CLASS', 'LEVEL', 'SUBJECT', 'SPECIALTY', 'ESTABLISHMENT']);
  });

  it('gives each entity one row per saved term, in term order', () => {
    const out = termResultsPart.produce(cardInput(['T2', 'T1']));
    expect(rows(out.students?.[7])).toMatchObject([
      { term: 'T1', average: 8.5, passRate: null, rank: 1, progress: null },
      { term: 'T2', average: 11, passRate: null, rank: 1, progress: 2.5 },
    ]);
    expect(rows(out.classes?.[1])?.[0]).toMatchObject({ term: 'T1', average: 8.5, passRate: 0, rank: 1, progress: null });
  });

  it('maps levels and streams to the card ids, subjects to their code', () => {
    const out = termResultsPart.produce(cardInput(['T1']));
    expect(rows(out.levels?.[10])?.[0]?.average).toBe(8.5);
    expect(rows(out.specialties?.[5])?.[0]?.average).toBe(14);
    expect(rows(out.subjects?.MATH)?.[0]).toMatchObject({ term: 'T1', average: 11.25, passRate: 50 });
    expect(rows(out.establishment)?.[0]).toMatchObject({ term: 'T1', average: 11.25, passRate: 50 });
  });

  it('without saved term analyses it produces nothing', () => {
    const input = { ...cardInput([]), termResults: undefined };
    expect(termResultsPart.produce(input)).toEqual({});
  });
});
