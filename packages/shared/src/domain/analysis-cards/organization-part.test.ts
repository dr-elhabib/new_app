import { describe, expect, it } from 'vitest';
import type { CardComputeInput, OrganizationPartData } from '../../schemas/analysis-cards';
import { calculateOrganization } from '../educational-organization/calculate';
import {
  organizationFixtureMiddle,
  organizationFixtureSecondary,
} from '../educational-organization/fixtures';
import { organizationPart } from './organization-part';

function baseCardInput(): CardComputeInput {
  return {
    subjectNamesAr: {},
    classes: [
      {
        id: 1,
        label: '1AM1',
        levelId: 10,
        levelLabel: '1AM',
        streamId: null,
        streamLabel: null,
        isSecondary: false,
      },
    ],
    students: [{ id: 1, nameAr: 'تلميذ 1AM 1', classId: 1, marksByTerm: { T1: {}, T2: {}, T3: {} } }],
    findings: [],
  };
}

describe('organizationPart', () => {
  it('returns {} when organization input is absent', () => {
    expect(organizationPart.produce(baseCardInput())).toEqual({});
  });

  it('a saved T1 -> student card shows إعادة متوقعة and its why line, level card has proposedNew', () => {
    const res = calculateOrganization(organizationFixtureMiddle());
    const out = organizationPart.produce({
      ...baseCardInput(),
      organization: { T1: res },
    });

    const studentPart = out.students?.[1];
    expect(studentPart?.key).toBe('EDUCATIONAL_ORGANIZATION');
    const stData = studentPart?.data as OrganizationPartData;
    expect(stData.kind).toBe('STUDENT');
    if (stData.kind === 'STUDENT') {
      expect(stData.stations[0]!.statusAr).toBe('إعادة متوقعة');
      expect(stData.stations[0]!.whyAr).toContain('إعادة متوقعة');
    }

    const levelPart = out.levels?.[10];
    expect(levelPart).toBeDefined();
    const lvlData = levelPart?.data as OrganizationPartData;
    if (lvlData.kind === 'LEVEL') {
      expect(lvlData.stations[0]!.proposedNew).toBe(1);
    }

    expect(out.establishment).toBeDefined();
    expect(out.classes?.[1]).toBeDefined();
    expect(out.students?.[999999]).toBeUndefined();
  });

  it('stream card sums its specialty rows and never produces NaN', () => {
    const secInput = organizationFixtureSecondary();
    const res = calculateOrganization(secInput);
    const out = organizationPart.produce({
      subjectNamesAr: {},
      classes: [
        {
          id: 4,
          label: '2AS-TM-CIV-1',
          levelId: 20,
          levelLabel: '2AS',
          streamId: 300,
          streamLabel: 'تقني رياضي',
          isSecondary: true,
        },
      ],
      students: [],
      findings: [],
      organization: { T1: res },
    });

    const streamPart = out.streams?.[300];
    expect(streamPart).toBeDefined();
    const data = streamPart?.data as OrganizationPartData;
    if (data.kind === 'STREAM') {
      const st = data.stations[0]!;
      expect(st.headcount).toBeGreaterThan(0);
      expect(Number.isNaN(st.averagePerGroup ?? 0)).toBe(false);
    }
  });
});
