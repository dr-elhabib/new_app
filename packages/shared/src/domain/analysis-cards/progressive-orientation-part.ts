import type {
  CardComputeInput,
  CardDiagnosisItem,
  CardPart,
  CardPartProducer,
  PartsByEntity,
  ProgressiveGroupStation,
  ProgressivePartData,
  ProgressiveStudentFindingItem,
  ProgressiveStudentStation,
} from '../../schemas/analysis-cards';
import type { OrientationStation } from '../../schemas/pre-orientation';
import type { Finding } from '../findings';
import type {
  HandledState,
  ProgressiveOrientationResult,
  ProgressiveStudentRow,
} from '../progressive-orientation/types';

const KEY = 'PROGRESSIVE';
const TITLE_AR = 'التوجيه التدريجي';
const ORDER = 5;
const STATIONS: OrientationStation[] = ['T1', 'T1T2'];

function findingsByTarget(
  findings: Finding[],
  handled: Record<string, HandledState>,
) {
  const byStudent = new Map<number, ProgressiveStudentFindingItem[]>();
  const byClass = new Map<number, CardDiagnosisItem[]>();
  const byLevelCode = new Map<string, CardDiagnosisItem[]>();
  const byStreamKey = new Map<string, CardDiagnosisItem[]>();
  const establishment: CardDiagnosisItem[] = [];

  for (const f of findings) {
    if (f.target.kind === 'STUDENT') {
      const sid = Number(f.target.id);
      const item: ProgressiveStudentFindingItem = {
        diagnosisTitleAr: f.diagnosis.titleAr,
        whyAr: f.whyAr,
        handled: handled[`${sid}:${f.diagnosis.id}`] ?? 'NOT_HANDLED',
      };
      byStudent.set(sid, [...(byStudent.get(sid) ?? []), item]);
    } else {
      const item: CardDiagnosisItem = { diagnosisTitleAr: f.diagnosis.titleAr, whyAr: f.whyAr };
      if (f.target.kind === 'CLASS') {
        const cid = Number(f.target.id);
        byClass.set(cid, [...(byClass.get(cid) ?? []), item]);
      } else if (f.target.kind === 'LEVEL') {
        const lid = String(f.target.id);
        byLevelCode.set(lid, [...(byLevelCode.get(lid) ?? []), item]);
      } else if (f.target.kind === 'STREAM') {
        const skey = String(f.target.id);
        byStreamKey.set(skey, [...(byStreamKey.get(skey) ?? []), item]);
      }
    }
  }
  return { byStudent, byClass, byLevelCode, byStreamKey, establishment };
}

function studentStation(
  station: OrientationStation,
  finalizedAt: string,
  r: ProgressiveStudentRow,
  findings: ProgressiveStudentFindingItem[],
): ProgressiveStudentStation {
  return {
    station,
    finalizedAt,
    previousProposedOptionNameAr: r.previous ? r.previous.proposedOptionNameAr : null,
    proposedOptionNameAr: r.current.proposedOptionNameAr,
    previousPlacedOptionNameAr: r.previous ? r.previous.placedOptionNameAr : null,
    placedOptionNameAr: r.current.placedOptionNameAr,
    wish1ProfileDelta: r.previous ? (r.metrics.wishProfileDeltas[1] ?? null) : null,
    wishChanges: r.metrics.wishChanges,
    findings,
  };
}

function groupStation(
  station: OrientationStation,
  finalizedAt: string,
  rows: ProgressiveStudentRow[],
  studentFindings: Map<number, ProgressiveStudentFindingItem[]>,
  diagnoses?: CardDiagnosisItem[],
): ProgressiveGroupStation {
  let compared = 0;
  let proposalChanged = 0;
  let handledCount = 0;
  let notHandledCount = 0;
  const diagCounts = new Map<string, number>();

  for (const r of rows) {
    if (r.metrics.proposalChanged !== null) {
      compared += 1;
      if (r.metrics.proposalChanged === 1) proposalChanged += 1;
    }
    const items = studentFindings.get(r.studentId) ?? [];
    for (const item of items) {
      diagCounts.set(item.diagnosisTitleAr, (diagCounts.get(item.diagnosisTitleAr) ?? 0) + 1);
      if (item.handled === 'HANDLED') handledCount += 1;
      else notHandledCount += 1;
    }
  }

  return {
    station,
    finalizedAt,
    compared,
    proposalChanged,
    handledCount,
    notHandledCount,
    byDiagnosis: [...diagCounts].map(([diagnosisTitleAr, count]) => ({ diagnosisTitleAr, count })),
    ...(diagnoses && diagnoses.length > 0 ? { diagnoses } : {}),
  };
}

const part = (data: ProgressivePartData): CardPart => ({
  key: KEY,
  titleAr: TITLE_AR,
  order: ORDER,
  data,
});

export const progressiveOrientationPart: CardPartProducer = {
  key: KEY,
  titleAr: TITLE_AR,
  scopes: ['STUDENT', 'CLASS', 'LEVEL', 'STREAM', 'ESTABLISHMENT'],
  order: ORDER,
  produce(input: CardComputeInput): PartsByEntity {
    const finalized: Array<{
      station: OrientationStation;
      result: ProgressiveOrientationResult;
      handled: Record<string, HandledState>;
      finalizedAt: string;
    }> = [];

    for (const station of STATIONS) {
      const entry = input.progressive?.[station];
      if (entry) finalized.push({ station, ...entry });
    }
    if (finalized.length === 0) return {};

    const classById = new Map(input.classes.map((c) => [c.id, c]));
    const students: Record<number, CardPart> = {};
    const perStudent = new Map<number, ProgressiveStudentStation[]>();

    for (const { station, result, handled, finalizedAt } of finalized) {
      const diags = findingsByTarget(result.findings ?? [], handled);
      for (const r of result.students) {
        perStudent.set(r.studentId, [
          ...(perStudent.get(r.studentId) ?? []),
          studentStation(station, finalizedAt, r, diags.byStudent.get(r.studentId) ?? []),
        ]);
      }
    }
    for (const [id, stations] of perStudent) students[id] = part({ kind: 'STUDENT', stations });

    const grouped = (
      keyOf: (r: ProgressiveStudentRow) => number | null,
      diagsOf: (
        diags: ReturnType<typeof findingsByTarget>,
        rows: ProgressiveStudentRow[],
        k: number,
      ) => CardDiagnosisItem[] | undefined,
    ): Record<number, CardPart> => {
      const stationsBy = new Map<number, ProgressiveGroupStation[]>();
      for (const { station, result, handled, finalizedAt } of finalized) {
        const diags = findingsByTarget(result.findings ?? [], handled);
        const rowsBy = new Map<number, ProgressiveStudentRow[]>();
        for (const r of result.students) {
          const k = keyOf(r);
          if (k === null) continue;
          rowsBy.set(k, [...(rowsBy.get(k) ?? []), r]);
        }
        for (const [k, rows] of rowsBy) {
          stationsBy.set(k, [
            ...(stationsBy.get(k) ?? []),
            groupStation(station, finalizedAt, rows, diags.byStudent, diagsOf(diags, rows, k)),
          ]);
        }
      }
      const out: Record<number, CardPart> = {};
      for (const [k, stations] of stationsBy) out[k] = part({ kind: 'GROUP', stations });
      return out;
    };

    return {
      students,
      classes: grouped(
        (r) => (classById.has(r.classId) ? r.classId : null),
        (diags, _rows, k) => diags.byClass.get(k),
      ),
      levels: grouped(
        (r) => classById.get(r.classId)?.levelId ?? null,
        (diags, rows) => (rows[0] ? diags.byLevelCode.get(rows[0].levelCode) : undefined),
      ),
      streams: grouped(
        (r) => {
          const c = classById.get(r.classId);
          return c?.isSecondary && c.streamId !== null ? c.streamId : null;
        },
        (diags, rows) =>
          rows[0]?.sourceStreamCode
            ? diags.byStreamKey.get(`${rows[0].levelCode}|${rows[0].sourceStreamCode}`)
            : undefined,
      ),
      establishment: part({
        kind: 'GROUP',
        stations: finalized.map(({ station, result, handled, finalizedAt }) => {
          const diags = findingsByTarget(result.findings ?? [], handled);
          return groupStation(station, finalizedAt, result.students, diags.byStudent, diags.establishment);
        }),
      }),
    };
  },
};
