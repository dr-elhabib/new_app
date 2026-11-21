import { describe, it, expect } from 'vitest';
import {
  interviewStatusEnum,
  interviewStartSchema,
  interviewEndSchema,
  selectSupportsSchema,
  followUpCreateSchema,
} from './casework';

describe('interview status enum', () => {
  it('includes IN_PROGRESS', () => {
    expect(interviewStatusEnum.options).toContain('IN_PROGRESS');
  });
});

describe('interviewStartSchema', () => {
  it('parses empty object', () => {
    expect(interviewStartSchema.parse({})).toBeDefined();
  });
});

describe('interviewEndSchema', () => {
  it('defaults openNewInterview to false', () => {
    expect(interviewEndSchema.parse({}).openNewInterview).toBe(false);
  });
  it('accepts openNewInterview: true', () => {
    expect(interviewEndSchema.parse({ openNewInterview: true }).openNewInterview).toBe(true);
  });
});

describe('selectSupportsSchema', () => {
  it('validates support selections', () => {
    const parsed = selectSupportsSchema.parse({
      diagnosisId: 1,
      supportStudentIds: [10],
      supportCounselorIds: [20],
      requiredProcedureIds: [],
      directionShedIds: [],
    });
    expect(parsed.diagnosisId).toBe(1);
    expect(parsed.supportStudentIds).toEqual([10]);
  });
});

describe('followUpCreateSchema group support', () => {
  it('accepts groupId for GROUP kind and defaults titleAr to empty', () => {
    const result = followUpCreateSchema.parse({
      kind: 'GROUP',
      groupId: 5,
    });
    expect(result.groupId).toBe(5);
    expect(result.titleAr).toBe('');
  });

  it('rejects INDIVIDUAL without studentId', () => {
    expect(() =>
      followUpCreateSchema.parse({
        kind: 'INDIVIDUAL',
        titleAr: 'متابعة بدون مستفيد',
      }),
    ).toThrow();
  });
});
