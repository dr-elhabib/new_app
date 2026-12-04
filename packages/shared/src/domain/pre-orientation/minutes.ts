import type { OrientationStation } from '../../schemas/pre-orientation';
import { OVERRIDE_PHASE_AR, ORIENTATION_STATION_AR, PRE_ORIENTATION_STATUS_AR } from './labels';
import type { PreOrientationInput, PreOrientationResult, StudentOrientationRow } from './types';

export interface MinutesStudentLine {
  nameAr: string;
  classCode: string;
  generalAverage: number | null;
  /** «الرغبة 2», «خارج الرغبات», or «تعديل المستشار». */
  noteAr: string;
}

export interface MinutesStreamBlock {
  nameAr: string;
  seats: number;
  admitted: number;
  waiting: number;
  cutoff: number | null;
  /** Set when the adviser changed the profile's default threshold for this year. */
  thresholdNoteAr: string | null;
  students: MinutesStudentLine[];
}

/** Everything the official minutes print («محضر إجراء عملية التوجيه المسبق»), built from a finalized copy. */
export interface PreOrientationMinutesView {
  station: OrientationStation;
  stationLabelAr: string;
  finalizedAt: string;
  referenceDate: string;
  counts: Array<{ labelAr: string; count: number }>;
  streams: MinutesStreamBlock[];
  /** Vocational options have no seats: their proposed students are listed per option. */
  vocational: Array<{ nameAr: string; students: MinutesStudentLine[] }>;
  lists: Array<{ titleAr: string; students: MinutesStudentLine[] }>;
  overrides: Array<{ nameAr: string; classCode: string; phaseAr: string; optionNameAr: string | null; reasonAr: string; outsideWishes: boolean }>;
}

const line = (r: StudentOrientationRow, noteAr: string): MinutesStudentLine => ({
  nameAr: r.nameAr,
  classCode: r.classCode,
  generalAverage: r.generalAverage,
  noteAr,
});

function placementNote(r: StudentOrientationRow): string {
  if (r.outsideWishes) return 'خارج الرغبات';
  if (r.placedByOverride) return 'تعديل المستشار';
  return r.grantedWishRank > 0 ? `الرغبة ${r.grantedWishRank}` : '';
}

const byAverageDesc = (a: MinutesStudentLine, b: MinutesStudentLine) =>
  (b.generalAverage ?? -1) - (a.generalAverage ?? -1) || a.nameAr.localeCompare(b.nameAr);

/** Pure: the minutes of one finalized station, from its frozen inputs and result. */
export function buildPreOrientationMinutes(params: {
  inputs: PreOrientationInput;
  result: PreOrientationResult;
  finalizedAt: string;
}): PreOrientationMinutesView {
  const { inputs, result } = params;
  const optionById = new Map(inputs.options.map((o) => [o.id, o]));
  const profileById = new Map(inputs.profiles.map((p) => [p.optionId, p]));
  const rowById = new Map(result.students.map((r) => [r.studentId, r]));

  const streams: MinutesStreamBlock[] = result.streams.map((s) => {
    const custom = inputs.settings.targetStreams[String(s.optionId)]?.threshold ?? null;
    const base = profileById.get(s.optionId)?.defaultThreshold ?? null;
    return {
      nameAr: s.nameAr,
      seats: s.seats,
      admitted: s.totalAdmitted,
      waiting: s.waitingCount,
      cutoff: s.cutoff,
      thresholdNoteAr:
        custom !== null && custom !== base ? `عتبة معدّلة هذه السنة: ${custom} (عتبة الملمح ${base ?? '—'})` : null,
      students: s.admittedStudentIds
        .flatMap((id) => {
          const r = rowById.get(id);
          return r ? [line(r, placementNote(r))] : [];
        })
        .sort(byAverageDesc),
    };
  });

  const vocationalOptions = inputs.options.filter((o) => o.type !== 'STREAM');
  const vocational = vocationalOptions
    .map((o) => ({
      nameAr: o.nameAr,
      students: result.students
        .filter((r) => r.proposedOptionId === o.id)
        .map((r) => line(r, r.outsideWishes ? 'خارج الرغبات' : PRE_ORIENTATION_STATUS_AR[r.status]))
        .sort(byAverageDesc),
    }))
    .filter((v) => v.students.length > 0);

  const listOf = (titleAr: string, pick: (r: StudentOrientationRow) => boolean, note: (r: StudentOrientationRow) => string) => ({
    titleAr,
    students: result.students.filter(pick).map((r) => line(r, note(r))).sort(byAverageDesc),
  });
  const lists = [
    listOf('في الانتظار (دون مقعد)', (r) => r.placementOutcome === 'WAITING', (r) => r.distributionWhyAr),
    listOf(PRE_ORIENTATION_STATUS_AR.EXPECTED_REPEAT, (r) => r.status === 'EXPECTED_REPEAT', () => ''),
    listOf(PRE_ORIENTATION_STATUS_AR.EXPECTED_LEAVE, (r) => r.status === 'EXPECTED_LEAVE', () => ''),
    listOf(PRE_ORIENTATION_STATUS_AR.INCOMPLETE, (r) => r.status === 'INCOMPLETE', (r) => r.missingInfo.join('، ')),
    listOf(PRE_ORIENTATION_STATUS_AR.NO_WISHES, (r) => r.status === 'NO_WISHES', () => ''),
    listOf(PRE_ORIENTATION_STATUS_AR.NO_STREAM_WISH, (r) => r.status === 'NO_STREAM_WISH', () => ''),
  ].filter((l) => l.students.length > 0);

  const overrides = inputs.overrides.flatMap((o) => {
    const r = rowById.get(o.studentId);
    if (!r) return [];
    const option = o.optionId !== null ? optionById.get(o.optionId) : undefined;
    const wished = o.optionId !== null && inputs.students.find((s) => s.id === o.studentId)?.wishes.some((w) => w.optionId === o.optionId);
    return [
      {
        nameAr: r.nameAr,
        classCode: r.classCode,
        phaseAr: OVERRIDE_PHASE_AR[o.phase],
        optionNameAr: option?.nameAr ?? null,
        reasonAr: o.reasonAr,
        outsideWishes: o.optionId !== null && !wished,
      },
    ];
  });

  const c = result.statusCounts;
  return {
    station: result.station,
    stationLabelAr: ORIENTATION_STATION_AR[result.station],
    finalizedAt: params.finalizedAt,
    referenceDate: result.referenceDate,
    counts: [
      { labelAr: 'مجموع التلاميذ', count: c.total },
      { labelAr: 'الموجّهون', count: c.placed },
      { labelAr: 'في الانتظار', count: c.waiting },
      { labelAr: PRE_ORIENTATION_STATUS_AR.EXPECTED_REPEAT, count: c.EXPECTED_REPEAT },
      { labelAr: PRE_ORIENTATION_STATUS_AR.EXPECTED_LEAVE, count: c.EXPECTED_LEAVE },
      { labelAr: PRE_ORIENTATION_STATUS_AR.INCOMPLETE, count: c.INCOMPLETE },
      { labelAr: PRE_ORIENTATION_STATUS_AR.NO_WISHES, count: c.NO_WISHES },
    ],
    streams,
    vocational,
    lists,
    overrides,
  };
}
