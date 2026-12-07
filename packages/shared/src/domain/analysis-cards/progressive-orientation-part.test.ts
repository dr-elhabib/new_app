import { describe, expect, it } from 'vitest';
import type { CardComputeInput, ProgressivePartData } from '../../schemas/analysis-cards';
import type { ProgressiveOrientationResult } from '../progressive-orientation/types';
import { progressiveOrientationPart } from './progressive-orientation-part';

function baseInput(
  progressive?: CardComputeInput['progressive'],
): CardComputeInput {
  return {
    students: [{ id: 1, nameAr: 'أحمد', classId: 10, marksByTerm: { T1: {}, T2: {}, T3: {} } }],
    classes: [{ id: 10, label: '4AM1', levelId: 4, levelLabel: 'الرابعة متوسط', streamId: null, streamLabel: null, isSecondary: false }],
    subjectNamesAr: {},
    findings: [],
    casework: {
      interviewsTotal: 0,
      interviewsDone: 0,
      interviewsScheduled: 0,
      interviewsInProgress: 0,
      interviewsCancelled: 0,
      followUpsTotal: 0,
      followUpsOpen: 0,
      followUpsResolved: 0,
      followUpsReferred: 0,
    },
    progressive,
  };
}

function makeResult(station: 'T1' | 'T1T2'): ProgressiveOrientationResult {
  return {
    station,
    students: [
      {
        studentId: 1,
        nameAr: 'أحمد',
        classId: 10,
        classCode: '4AM1',
        levelCode: '4AM',
        sourceStreamCode: null,
        current: {
          status: 'CANDIDATE',
          generalAverage: 12,
          wishes: [],
          profileAverages: {},
          proposedOptionId: 2,
          proposedOptionNameAr: 'آداب',
          placementOutcome: 'PLACED',
          placedOptionId: 2,
          placedOptionNameAr: 'آداب',
        },
        previous:
          station === 'T1T2'
            ? {
                status: 'CANDIDATE',
                generalAverage: 13,
                wishes: [],
                profileAverages: {},
                proposedOptionId: 1,
                proposedOptionNameAr: 'علوم وتكنولوجيا',
                placementOutcome: 'PLACED',
                placedOptionId: 1,
                placedOptionNameAr: 'علوم وتكنولوجيا',
              }
            : null,
        arrival: false,
        wishChanges: [],
        laterWishChanges: [],
        metrics: {
          proposalChanged: station === 'T1T2' ? 1 : null,
          wishProfileDeltas: station === 'T1T2' ? { 1: -1.5 } : {},
          wishUnsatisfiedPoints: { 1: 1 },
          statusDowngrade: station === 'T1T2' ? 0 : null,
          waiting: 0,
          untappedProfileGap: null,
          persistentMissing: station === 'T1T2' ? 0 : null,
          wishChanges: 1,
        },
      },
    ],
    departures: [],
    overview:
      station === 'T1T2'
        ? {
            compared: 1,
            arrivals: 0,
            departures: 0,
            proposalChanged: 1,
            toOtherStream: 1,
            toNoProposal: 0,
            toRepeatOrLeave: 0,
            wishChangeCount: 1,
          }
        : null,
    movement: [],
    findings: [
      {
        target: { kind: 'STUDENT', id: 1, labelAr: 'أحمد' },
        ruleId: 1,
        diagnosis: {
          id: 50,
          version: 1,
          titleAr: 'تراجع ملمح الرغبة 1',
          categoryAr: 'التوجيه',
          supportStudents: [],
          supportCounselors: [],
          requiredProcedures: [],
          directionSheds: [],
          supports: [],
        },
        values: [],
        whyAr: 'تطور ملمح الرغبة 1 ≤ -1',
      },
    ],
    byDiagnosis: [],
    proposedGroups: [],
    warnings: [],
  };
}

describe('progressiveOrientationPart', () => {
  it('returns empty when there is no finalized progressive history', () => {
    expect(progressiveOrientationPart.produce(baseInput())).toEqual({});
  });

  it('T1-only history produces one station block without comparison fields', () => {
    const out = progressiveOrientationPart.produce(
      baseInput({
        T1: {
          result: makeResult('T1'),
          handled: { '1:50': 'SCHEDULED' },
          finalizedAt: '2026-12-20T10:00:00Z',
        },
      }),
    );
    const data = out.students?.[1]?.data as ProgressivePartData;
    expect(data.kind).toBe('STUDENT');
    if (data.kind !== 'STUDENT') return;
    expect(data.stations).toHaveLength(1);
    expect(data.stations[0]).toMatchObject({
      station: 'T1',
      previousProposedOptionNameAr: null,
      proposedOptionNameAr: 'آداب',
      wish1ProfileDelta: null,
      wishChanges: 1,
    });
    expect(data.stations[0]!.findings[0]!.handled).toBe('SCHEDULED');
  });

  it('T1T2 history computes class counts and handled/not-handled counts', () => {
    const out = progressiveOrientationPart.produce(
      baseInput({
        T1T2: {
          result: makeResult('T1T2'),
          handled: { '1:50': 'HANDLED' },
          finalizedAt: '2027-03-20T10:00:00Z',
        },
      }),
    );
    const classData = out.classes?.[10]?.data as ProgressivePartData;
    expect(classData.kind).toBe('GROUP');
    if (classData.kind !== 'GROUP') return;
    expect(classData.stations[0]).toMatchObject({
      station: 'T1T2',
      compared: 1,
      proposalChanged: 1,
      handledCount: 1,
      notHandledCount: 0,
    });
  });
});
