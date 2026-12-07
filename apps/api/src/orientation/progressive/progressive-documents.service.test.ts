import { describe, expect, it, vi } from 'vitest';
import { ErrorCode, type ProgressiveOrientationResult } from '@oriachad/shared';
import type { OwnerScope } from '../../access/scope';
import { TypstRenderer } from '../../typst/typst-renderer';
import { type ProgressiveHistoryRow, ProgressiveRepository } from './progressive.repository';
import { ProgressiveDocumentsService } from './progressive-documents.service';

const scope: OwnerScope = { adviserId: 1, yearId: 1, readOnly: false };

function makeHistory(station: 'T1' | 'T1T2'): ProgressiveHistoryRow {
  const result: ProgressiveOrientationResult = {
    station,
    students: [
      {
        studentId: 2,
        nameAr: 'ياسين',
        classId: 10,
        classCode: '4AM1',
        levelCode: '4AM',
        sourceStreamCode: null,
        arrival: false,
        wishChanges: [],
        laterWishChanges: [],
        current: {
          status: 'CANDIDATE',
          generalAverage: 12,
          wishes: [],
          profileAverages: {},
          proposedOptionId: 1,
          proposedOptionNameAr: 'علوم وتكنولوجيا',
          placementOutcome: 'PLACED',
          placedOptionId: 1,
          placedOptionNameAr: 'علوم وتكنولوجيا',
        },
        previous:
          station === 'T1T2'
            ? {
                status: 'CANDIDATE',
                generalAverage: 12,
                wishes: [],
                profileAverages: {},
                proposedOptionId: 1,
                proposedOptionNameAr: 'علوم وتكنولوجيا',
                placementOutcome: 'PLACED',
                placedOptionId: 1,
                placedOptionNameAr: 'علوم وتكنولوجيا',
              }
            : null,
        metrics: {
          proposalChanged: station === 'T1T2' ? 0 : null,
          wishProfileDeltas: {},
          wishUnsatisfiedPoints: {},
          statusDowngrade: station === 'T1T2' ? 0 : null,
          waiting: 0,
          untappedProfileGap: null,
          persistentMissing: station === 'T1T2' ? 0 : null,
          wishChanges: 0,
        },
      },
      {
        studentId: 1,
        nameAr: 'أحمد',
        classId: 10,
        classCode: '4AM1',
        levelCode: '4AM',
        sourceStreamCode: null,
        arrival: false,
        wishChanges: [],
        laterWishChanges: [],
        current: {
          status: 'CANDIDATE',
          generalAverage: 11,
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
        metrics: {
          proposalChanged: station === 'T1T2' ? 1 : null,
          wishProfileDeltas: {},
          wishUnsatisfiedPoints: {},
          statusDowngrade: station === 'T1T2' ? 0 : null,
          waiting: 0,
          untappedProfileGap: null,
          persistentMissing: station === 'T1T2' ? 0 : null,
          wishChanges: 0,
        },
      },
    ],
    departures: [],
    overview:
      station === 'T1T2'
        ? {
            compared: 2,
            arrivals: 0,
            departures: 0,
            proposalChanged: 1,
            toOtherStream: 1,
            toNoProposal: 0,
            toRepeatOrLeave: 0,
            wishChangeCount: 0,
          }
        : null,
    movement:
      station === 'T1T2'
        ? [
            { fromNameAr: 'علوم وتكنولوجيا', toNameAr: 'علوم وتكنولوجيا', count: 1 },
            { fromNameAr: 'علوم وتكنولوجيا', toNameAr: 'آداب', count: 1 },
          ]
        : [],
    findings: [],
    byDiagnosis: [],
    proposedGroups: [],
    warnings: [],
  };

  return {
    id: 1,
    version: 1,
    generatedAt: new Date('2027-03-10T10:00:00Z'),
    finalizedAt: new Date('2027-03-11T10:00:00Z'),
    inputs: {
      station,
      current: {
        station,
        generatedAt: '2027-03-10T10:00:00Z',
        options: [],
        students: [],
      },
      previous: null,
      desireChanges: [],
      rules: [],
      subjectNamesAr: {},
    },
    result,
    notes: [{ studentId: 1, noteAr: 'ملاحظة مهمة', updatedAt: '2027-03-11T10:00:00Z' }],
    handled: {},
  };
}

describe('ProgressiveDocumentsService', () => {
  const renderer = new TypstRenderer();

  function makeService(history: ProgressiveHistoryRow | null) {
    const repo = new ProgressiveRepository({} as never);
    vi.spyOn(repo, 'findLatestHistory').mockResolvedValue(history);
    const profile = {
      getPrintHeader: vi.fn().mockResolvedValue({
        schoolNameAr: 'متوسطة الاختبار',
        schoolYearLabel: '2026/2027',
        wilayaAr: 'الجزائر',
      }),
      getAdviserName: vi.fn().mockResolvedValue('أستاذ التوجيه'),
    };
    const logos = { forAdviser: vi.fn().mockResolvedValue(undefined) };
    return new ProgressiveDocumentsService(
      repo,
      profile as never,
      logos as never,
      renderer,
    );
  }

  it('rejects never-finalized station with 409 CONFLICT', async () => {
    const svc = makeService(null);
    await expect(svc.getMinutesData(scope, 'T1T2')).rejects.toMatchObject({
      code: ErrorCode.CONFLICT,
    });
  });

  it('minutes data of T1T2 has movement totals equal to overview.compared and T1 has no movement', async () => {
    const t2Svc = makeService(makeHistory('T1T2'));
    const { minutes: m2 } = await t2Svc.getMinutesData(scope, 'T1T2');
    const movementSum = m2.movement.reduce((acc, r) => acc + r.count, 0);
    expect(movementSum).toBe(m2.overview!.compared);

    const t1Svc = makeService(makeHistory('T1'));
    const { minutes: m1 } = await t1Svc.getMinutesData(scope, 'T1');
    expect(m1.movement).toEqual([]);
    expect(m1.overview).toBeNull();
  });

  it('card data lists every student of the class in nameAr order and compiles both Typst templates', async () => {
    const svc = makeService(makeHistory('T1T2'));
    const cards = await svc.getCardsData(scope, 'T1T2', 10);
    expect(cards.students.map((s) => s.nameAr)).toEqual(['أحمد', 'ياسين']);
    expect(cards.students[0]!.noteAr).toBe('ملاحظة مهمة');

    const minutesPdf = await svc.minutesPdf(scope, 'T1T2');
    expect(minutesPdf.bytes.subarray(0, 4).toString()).toBe('%PDF');

    const cardsPdf = await svc.cardsPdf(scope, 'T1T2', 10);
    expect(cardsPdf.bytes.subarray(0, 4).toString()).toBe('%PDF');
  });
});
