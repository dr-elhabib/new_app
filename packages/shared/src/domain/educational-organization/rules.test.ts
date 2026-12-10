import { describe, expect, it } from 'vitest';
import type { ResolvedRule } from '../findings';
import { computeRowGroups } from './groups';
import { evaluateOrganizationRules } from './rules';
import type { OrganizationRowResult, OrganizationStudentLine } from './types';

const diag = (id: number, titleAr: string) => ({
  id,
  version: 1,
  titleAr,
  categoryAr: 'التنظيم التربوي',
  supports: [],
  supportStudents: [],
  supportCounselors: [],
  requiredProcedures: [],
  directionSheds: [],
});

describe('evaluateOrganizationRules', () => {
  it('PROMOTION_GAP [-1, 0) matches 9.60 against 10, not 10.00 or 8.90; null average gives no finding', () => {
    const rules: ResolvedRule[] = [
      {
        id: 1,
        target: 'STUDENT',
        combine: 'AND',
        conditions: [
          {
            metric: { kind: 'PROMOTION_GAP' as never },
            min: { value: -1, inclusive: true },
            max: { value: 0, inclusive: false },
          },
        ],
        proposeGroup: true,
        diagnosis: diag(1, 'على عتبة الانتقال'),
      },
    ];

    const students: OrganizationStudentLine[] = [
      {
        studentId: 1,
        nameAr: 'أحمد',
        classId: 1,
        classCode: '1AM-1',
        rowKey: '1AM||',
        average: 9.6,
        age: 12,
        repeatCount: 0,
        status: 'REPEAT',
        statusOverridden: false,
        whyAr: '',
      },
      {
        studentId: 2,
        nameAr: 'سارة',
        classId: 1,
        classCode: '1AM-1',
        rowKey: '1AM||',
        average: 10,
        age: 12,
        repeatCount: 0,
        status: 'PASS',
        statusOverridden: false,
        whyAr: '',
      },
      {
        studentId: 3,
        nameAr: 'ياسين',
        classId: 1,
        classCode: '1AM-1',
        rowKey: '1AM||',
        average: 8.9,
        age: 12,
        repeatCount: 0,
        status: 'REPEAT',
        statusOverridden: false,
        whyAr: '',
      },
      {
        studentId: 4,
        nameAr: 'ليلى',
        classId: 1,
        classCode: '1AM-1',
        rowKey: '1AM||',
        average: null,
        age: 12,
        repeatCount: 0,
        status: 'UNKNOWN',
        statusOverridden: false,
        whyAr: '',
      },
    ];

    const res = evaluateOrganizationRules({
      rules,
      students,
      rows: [],
      classes: [],
      subjectsByStudent: {},
      admissionByRow: { '1AM||': 10 },
      maxAgeByRow: { '1AM||': 15 },
      names: {},
    });

    expect(res.findings.map((f) => f.target.id)).toEqual([1]);
    expect(res.proposedGroups).toEqual([
      {
        ruleId: 1,
        nameAr: 'على عتبة الانتقال',
        diagnosisId: 1,
        studentIds: [1],
      },
    ]);
  });

  it('LEVEL rule GROUP_SHORTFALL >= 1 matches 1AM in the 172 example; STREAM rule evaluates per specialty row', () => {
    const rules: ResolvedRule[] = [
      {
        id: 2,
        target: 'LEVEL',
        combine: 'AND',
        conditions: [
          {
            metric: { kind: 'GROUP_SHORTFALL' as never },
            min: { value: 1, inclusive: true },
          },
        ],
        proposeGroup: false,
        diagnosis: diag(2, 'عجز في الأفواج'),
      },
      {
        id: 3,
        target: 'STREAM',
        combine: 'AND',
        conditions: [
          {
            metric: { kind: 'GROUP_SHORTFALL' as never },
            min: { value: 1, inclusive: true },
          },
        ],
        proposeGroup: false,
        diagnosis: diag(2, 'عجز في الأفواج'),
      },
    ];

    const rows: OrganizationRowResult[] = [
      {
        row: {
          key: '1AM||',
          levelCode: '1AM',
          streamCode: null,
          specialtyCode: null,
          labelAr: 'الأولى متوسط',
          levelOrder: 1,
          order: 1,
          isEntryLevel: true,
          isTopLevel: false,
          hasClassToday: true,
        },
        open: true,
        counts: {
          registered: 0,
          pass: 0,
          repeat: 32,
          leave: 0,
          unknown: 0,
          leavingWithPass: 0,
          fromBelow: 140,
          arrivals: 0,
          transfersOut: 0,
          headcount: 172,
        },
        groups: computeRowGroups({
          headcount: 172,
          maxPerGroup: 40,
          tolerance: 0,
          minGroupSize: 20,
          currentGroups: 4,
          approvedGroups: 4,
          cellGroupsOverride: null,
          decision: null,
        }),
        whyAr: '',
        shortfallWhyAr: null,
        sources: {},
        cellOverridden: false,
      },
      {
        row: {
          key: '2AS|TM|ENG_CIV',
          levelCode: '2AS',
          streamCode: 'TM',
          specialtyCode: 'ENG_CIV',
          labelAr: 'هندسة مدنية — تابعة لشعبة تقني رياضي',
          levelOrder: 2,
          order: 1,
          isEntryLevel: false,
          isTopLevel: false,
          hasClassToday: true,
        },
        open: true,
        counts: {
          registered: 0,
          pass: 0,
          repeat: 5,
          leave: 0,
          unknown: 0,
          leavingWithPass: 0,
          fromBelow: 45,
          arrivals: 0,
          transfersOut: 0,
          headcount: 50,
        },
        groups: computeRowGroups({
          headcount: 50,
          maxPerGroup: 40,
          tolerance: 0,
          minGroupSize: 20,
          currentGroups: 1,
          approvedGroups: 1,
          cellGroupsOverride: null,
          decision: null,
        }),
        whyAr: '',
        shortfallWhyAr: null,
        sources: {},
        cellOverridden: false,
      },
      {
        row: {
          key: '2AS|TM|ENG_ELEC',
          levelCode: '2AS',
          streamCode: 'TM',
          specialtyCode: 'ENG_ELEC',
          labelAr: 'هندسة كهربائية — تابعة لشعبة تقني رياضي',
          levelOrder: 2,
          order: 2,
          isEntryLevel: false,
          isTopLevel: false,
          hasClassToday: true,
        },
        open: true,
        counts: {
          registered: 0,
          pass: 0,
          repeat: 2,
          leave: 0,
          unknown: 0,
          leavingWithPass: 0,
          fromBelow: 20,
          arrivals: 0,
          transfersOut: 0,
          headcount: 22,
        },
        groups: computeRowGroups({
          headcount: 22,
          maxPerGroup: 40,
          tolerance: 0,
          minGroupSize: 20,
          currentGroups: 1,
          approvedGroups: 1,
          cellGroupsOverride: null,
          decision: null,
        }),
        whyAr: '',
        shortfallWhyAr: null,
        sources: {},
        cellOverridden: false,
      },
    ];

    const res = evaluateOrganizationRules({
      rules,
      students: [],
      rows,
      classes: [],
      subjectsByStudent: {},
      admissionByRow: {},
      maxAgeByRow: {},
      names: {},
    });

    const levelFindings = res.findings.filter((f) => f.target.kind === 'LEVEL');
    const streamFindings = res.findings.filter((f) => f.target.kind === 'STREAM');
    expect(levelFindings.map((f) => f.target.id)).toContain('1AM');
    expect(streamFindings.map((f) => f.target.id)).toEqual(['2AS|TM|ENG_CIV']);
  });
});
