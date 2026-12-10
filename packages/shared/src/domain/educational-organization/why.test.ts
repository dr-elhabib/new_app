import { describe, expect, it } from 'vitest';
import { computeRowGroups } from './groups';
import { rowWhyAr, shortfallWhyAr, studentWhyAr } from './why';

describe('why lines', () => {
  it('studentWhyAr for REPEAT', () => {
    expect(
      studentWhyAr({
        stationAr: 'ف1',
        average: 8.75,
        admissionAverage: 10,
        age: 16,
        maxAge: 17,
        repeatCount: 0,
        maxRepeats: 1,
        status: 'REPEAT',
      }),
    ).toBe('معدل ف1 = 8.75 < 10 · السن 16 ≤ 17 · الإعادات 0 < 1 → إعادة متوقعة');
  });

  it('studentWhyAr for average null', () => {
    expect(
      studentWhyAr({
        stationAr: 'ف1',
        average: null,
        admissionAverage: 10,
        age: 16,
        maxAge: 17,
        repeatCount: 0,
        maxRepeats: 1,
        status: 'UNKNOWN',
      }),
    ).toBe('لا يوجد معدل ف1 → غير مصنَّف');
  });

  it('shortfallWhyAr for 1AM, 172, approved 4 x 40', () => {
    const groups = computeRowGroups({
      headcount: 172,
      maxPerGroup: 40,
      tolerance: 0,
      minGroupSize: 20,
      currentGroups: 4,
      approvedGroups: 4,
      cellGroupsOverride: null,
      decision: null,
    });
    expect(
      shortfallWhyAr({
        row: {
          key: '1AM||',
          levelCode: '1AM',
          streamCode: null,
          specialtyCode: null,
          labelAr: '1AM',
          levelOrder: 1,
          order: 1,
          isEntryLevel: true,
          isTopLevel: false,
          hasClassToday: true,
        },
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
        groups,
      }),
    ).toBe(
      '1AM: التعداد المتوقع 172 · المعتمد 4 أفواج × 40 = 160 · 12 تلميذًا دون مقعد → ⌈172/40⌉ = 5 → فتح فوج جديد واحد (34.4 تلميذ/فوج بعد الفتح)',
    );
  });

  it('shortfallWhyAr returns null when proposedNew === 0', () => {
    const groups = computeRowGroups({
      headcount: 70,
      maxPerGroup: 40,
      tolerance: 0,
      minGroupSize: 20,
      currentGroups: 3,
      approvedGroups: 3,
      cellGroupsOverride: null,
      decision: null,
    });
    expect(
      shortfallWhyAr({
        row: {
          key: '2AS|SE|',
          levelCode: '2AS',
          streamCode: 'SE',
          specialtyCode: null,
          labelAr: '2AS علوم تجريبية',
          levelOrder: 2,
          order: 1,
          isEntryLevel: false,
          isTopLevel: false,
          hasClassToday: true,
        },
        counts: {
          registered: 0,
          pass: 0,
          repeat: 6,
          leave: 0,
          unknown: 0,
          leavingWithPass: 0,
          fromBelow: 62,
          arrivals: 3,
          transfersOut: 1,
          headcount: 70,
        },
        groups,
      }),
    ).toBeNull();
  });

  it('rowWhyAr contains = 70, ⌈70 / 40⌉ and المعتمد 3 → فائض 1 for §6.5 example', () => {
    const groups = computeRowGroups({
      headcount: 70,
      maxPerGroup: 40,
      tolerance: 0,
      minGroupSize: 20,
      currentGroups: 3,
      approvedGroups: 3,
      cellGroupsOverride: null,
      decision: null,
    });
    const text = rowWhyAr({
      row: {
        key: '2AS|SE|',
        levelCode: '2AS',
        streamCode: 'SE',
        specialtyCode: null,
        labelAr: '2AS علوم تجريبية',
        levelOrder: 2,
        order: 1,
        isEntryLevel: false,
        isTopLevel: false,
        hasClassToday: true,
      },
      counts: {
        registered: 0,
        pass: 0,
        repeat: 6,
        leave: 0,
        unknown: 0,
        leavingWithPass: 0,
        fromBelow: 62,
        arrivals: 3,
        transfersOut: 1,
        headcount: 70,
      },
      groups,
      flowsIn: [
        {
          fromLabelAr: 'ج.م علوم وتكنولوجيا',
          passers: 112,
          ratePct: 55,
          count: 62,
        },
      ],
    });
    expect(text).toContain('= 70');
    expect(text).toContain('⌈70 / 40⌉');
    expect(text).toContain('المعتمد 3 → فائض 1');
  });
});
