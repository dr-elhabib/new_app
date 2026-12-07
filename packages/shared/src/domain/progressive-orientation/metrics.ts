import type {
  ProgressiveMetricSet,
  ProgressiveOption,
  ProgressiveOrientationInput,
  ProgressivePointView,
  ProgressiveStudentStatus,
  ProgressiveWishChange,
} from './types';

const isNum = (v: number | null | undefined): v is number =>
  typeof v === 'number' && Number.isFinite(v);

const isMissingStatus = (s: ProgressiveStudentStatus): boolean =>
  s === 'NO_WISHES' || s === 'INCOMPLETE';

export function progressiveWishWindow(
  input: Pick<ProgressiveOrientationInput, 'station' | 'current' | 'previous'>,
): { from: string | null; until: string; inverted: boolean } {
  const until = input.current.generatedAt;
  if (input.station === 'T1') {
    return { from: null, until, inverted: false };
  }
  const from = input.previous?.generatedAt ?? null;
  const inverted = from !== null && from > until;
  return { from, until, inverted };
}

export function computeStudentMetrics(params: {
  levelCode: string;
  sourceStreamCode: string | null;
  current: ProgressivePointView;
  previous: ProgressivePointView | null;
  currentOptions: ProgressiveOption[];
  wishChanges: ProgressiveWishChange[];
}): ProgressiveMetricSet {
  const { levelCode, sourceStreamCode, current, previous, currentOptions, wishChanges } = params;
  const hasPrev = previous !== null;

  const proposalChanged = hasPrev
    ? previous.proposedOptionId !== current.proposedOptionId || previous.status !== current.status
      ? 1
      : 0
    : null;

  const wishProfileDeltas: Record<number, number | null> = {};
  const wishUnsatisfiedPoints: Record<number, number | null> = {};

  for (const w of current.wishes) {
    if (w.optionType !== 'STREAM') {
      if (hasPrev) wishProfileDeltas[w.rank] = null;
      wishUnsatisfiedPoints[w.rank] = null;
      continue;
    }

    if (hasPrev) {
      const curProf = current.profileAverages[w.optionId];
      const prevProf = previous.profileAverages[w.optionId];
      wishProfileDeltas[w.rank] = isNum(curProf) && isNum(prevProf) ? curProf - prevProf : null;
    }

    const prevWish = previous?.wishes.find((pw) => pw.optionId === w.optionId);
    if (w.satisfied === null || (prevWish && prevWish.satisfied === null)) {
      wishUnsatisfiedPoints[w.rank] = null;
    } else {
      let count = w.satisfied === false ? 1 : 0;
      if (prevWish && prevWish.satisfied === false) count += 1;
      wishUnsatisfiedPoints[w.rank] = count;
    }
  }

  const statusDowngrade = hasPrev
    ? previous.status === 'CANDIDATE' &&
      (current.status === 'EXPECTED_REPEAT' || current.status === 'EXPECTED_LEAVE')
      ? 1
      : 0
    : null;

  const waiting = current.placementOutcome === 'WAITING' ? 1 : 0;

  const wishedStreamIds = new Set(
    current.wishes.filter((w) => w.optionType === 'STREAM').map((w) => w.optionId),
  );
  const wishedProfs = current.wishes
    .filter((w) => w.optionType === 'STREAM')
    .map((w) => current.profileAverages[w.optionId])
    .filter(isNum);
  const unwishedProfs = currentOptions
    .filter(
      (opt) =>
        opt.type === 'STREAM' &&
        opt.levelCode === levelCode &&
        opt.sourceStreamCode === sourceStreamCode &&
        !wishedStreamIds.has(opt.id),
    )
    .map((opt) => current.profileAverages[opt.id])
    .filter(isNum);

  const untappedProfileGap =
    wishedProfs.length > 0 && unwishedProfs.length > 0
      ? Math.max(...unwishedProfs) - Math.max(...wishedProfs)
      : null;

  const persistentMissing = hasPrev
    ? isMissingStatus(previous.status) && isMissingStatus(current.status)
      ? 1
      : 0
    : null;

  return {
    proposalChanged,
    wishProfileDeltas,
    wishUnsatisfiedPoints,
    statusDowngrade,
    waiting,
    untappedProfileGap,
    persistentMissing,
    wishChanges: wishChanges.length,
  };
}
