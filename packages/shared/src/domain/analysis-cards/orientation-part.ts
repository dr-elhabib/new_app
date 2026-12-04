import type {
  CardComputeInput,
  CardPart,
  CardPartProducer,
  OrientationGroupStation,
  OrientationPartData,
  OrientationStudentStation,
  PartsByEntity,
} from '../../schemas/analysis-cards';
import type { OrientationStation, PreOrientationStudentStatus } from '../../schemas/pre-orientation';
import type { PreOrientationResult, StudentOrientationRow } from '../pre-orientation/types';

/**
 * ORIENTATION card part: the latest finalized pre-orientation of each station (ف1, ف2).
 * Pure: the caller passes only finalized results (orientation_draft_history), never a working draft.
 * STUDENT shows each station's wishes, proposal and placement; CLASS, LEVEL, STREAM (secondary)
 * and ESTABLISHMENT count students per status and per placed option.
 */

const KEY = 'ORIENTATION';
const TITLE_AR = 'التوجيه المسبق';
const ORDER = 4;
const STATIONS: OrientationStation[] = ['T1', 'T1T2'];

const emptyStatusCounts = (): Record<PreOrientationStudentStatus, number> => ({
  CANDIDATE: 0,
  NO_WISHES: 0,
  INCOMPLETE: 0,
  EXPECTED_REPEAT: 0,
  EXPECTED_LEAVE: 0,
  NO_STREAM_WISH: 0,
});

function studentStation(station: OrientationStation, r: StudentOrientationRow): OrientationStudentStation {
  return {
    station,
    status: r.status,
    statusOverridden: r.statusOverridden,
    generalAverage: r.generalAverage,
    wishes: r.wishEvaluations.map((w) => ({
      rank: w.rank,
      optionNameAr: w.optionNameAr,
      profileAverage: w.profileAverage,
      satisfied: w.satisfied,
    })),
    proposedOptionNameAr: r.proposedOptionNameAr,
    proposedByOverride: r.proposedByOverride,
    outsideWishes: r.outsideWishes,
    proposalWhyAr: r.proposalWhyAr,
    placementOutcome: r.placementOutcome,
    placedOptionNameAr: r.placedOptionNameAr,
    placedByOverride: r.placedByOverride,
    grantedWishRank: r.grantedWishRank,
  };
}

function groupStation(station: OrientationStation, rows: StudentOrientationRow[]): OrientationGroupStation {
  const byStatus = emptyStatusCounts();
  const byOption = new Map<string, number>();
  let placed = 0;
  let waiting = 0;
  for (const r of rows) {
    byStatus[r.status] += 1;
    if (r.placementOutcome === 'WAITING') waiting += 1;
    if (r.placementOutcome === 'PLACED' && r.placedOptionNameAr) {
      placed += 1;
      byOption.set(r.placedOptionNameAr, (byOption.get(r.placedOptionNameAr) ?? 0) + 1);
    }
  }
  return {
    station,
    total: rows.length,
    byStatus,
    placed,
    waiting,
    byPlacedOption: [...byOption].map(([nameAr, count]) => ({ nameAr, count })).sort((a, b) => b.count - a.count || a.nameAr.localeCompare(b.nameAr)),
  };
}

const part = (data: OrientationPartData): CardPart => ({ key: KEY, titleAr: TITLE_AR, order: ORDER, data });

export const orientationPart: CardPartProducer = {
  key: KEY,
  titleAr: TITLE_AR,
  scopes: ['STUDENT', 'CLASS', 'LEVEL', 'STREAM', 'ESTABLISHMENT'],
  order: ORDER,
  produce(input: CardComputeInput): PartsByEntity {
    const finalized = STATIONS.flatMap((station) => {
      const result: PreOrientationResult | undefined = input.orientation?.[station];
      return result ? [{ station, result }] : [];
    });
    if (finalized.length === 0) return {};

    const classById = new Map(input.classes.map((c) => [c.id, c]));
    const students: Record<number, CardPart> = {};
    const perStudent = new Map<number, OrientationStudentStation[]>();
    for (const { station, result } of finalized) {
      for (const r of result.students) {
        perStudent.set(r.studentId, [...(perStudent.get(r.studentId) ?? []), studentStation(station, r)]);
      }
    }
    for (const [id, stations] of perStudent) students[id] = part({ kind: 'STUDENT', stations });

    /** Counts per group key, one entry per finalized station. */
    const grouped = (keyOf: (r: StudentOrientationRow) => number | null): Record<number, CardPart> => {
      const stationsBy = new Map<number, OrientationGroupStation[]>();
      for (const { station, result } of finalized) {
        const rowsBy = new Map<number, StudentOrientationRow[]>();
        for (const r of result.students) {
          const k = keyOf(r);
          if (k === null) continue;
          rowsBy.set(k, [...(rowsBy.get(k) ?? []), r]);
        }
        for (const [k, rows] of rowsBy) stationsBy.set(k, [...(stationsBy.get(k) ?? []), groupStation(station, rows)]);
      }
      const out: Record<number, CardPart> = {};
      for (const [k, stations] of stationsBy) out[k] = part({ kind: 'GROUP', stations });
      return out;
    };

    return {
      students,
      classes: grouped((r) => (classById.has(r.classId) ? r.classId : null)),
      levels: grouped((r) => classById.get(r.classId)?.levelId ?? null),
      streams: grouped((r) => {
        const c = classById.get(r.classId);
        return c?.isSecondary && c.streamId !== null ? c.streamId : null;
      }),
      establishment: part({
        kind: 'GROUP',
        stations: finalized.map(({ station, result }) => groupStation(station, result.students)),
      }),
    };
  },
};
