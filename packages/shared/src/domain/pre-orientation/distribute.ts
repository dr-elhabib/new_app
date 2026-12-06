import type { PreOrientationSettingsBody } from '../../schemas/pre-orientation';
import { isOptionAllowedForStudent } from './classify';
import { computeProfileAverage } from './profiles';
import type {
  PlacementOutcome,
  PlacementRound,
  PreOrientationOption,
  PreOrientationOverride,
  PreOrientationProfile,
  PreOrientationStudent,
  StreamDistributionSummary,
  WishEvaluation,
} from './types';
import type { ProposalOutcome } from './propose';

export interface StudentStage1State {
  student: PreOrientationStudent;
  ageAtReference: number;
  generalAverage: number | null;
  marks: Readonly<Record<string, number | null>>;
  statusOverridden: boolean;
  proposal: ProposalOutcome;
  placementOverride?: PreOrientationOverride;
  proposalOverride?: PreOrientationOverride;
  invalidStatusOverride: boolean;
}

export interface StudentDistributionOutcome {
  placementOutcome: PlacementOutcome;
  placedOptionId: number | null;
  placedOptionNameAr: string | null;
  placedRound: PlacementRound | null;
  grantedWishRank: number;
  placedByOverride: boolean;
  outsideWishes: boolean;
  distributionWhyAr: string;
  invalidPlacementOverride: boolean;
}

interface DeferredCandidate {
  state: StudentStage1State;
  wishQueue: number[];
  cursor: number;
  rejections: string[];
}

function profileScoreForStream(
  state: StudentStage1State,
  optionId: number,
  profilesByOptionId: ReadonlyMap<number, PreOrientationProfile>,
): number {
  const existing = state.proposal.profileAverages[optionId];
  if (typeof existing === 'number' && Number.isFinite(existing)) return existing;
  const profile = profilesByOptionId.get(optionId);
  if (!profile) return -Infinity;
  return computeProfileAverage(profile, state.marks).value ?? -Infinity;
}

/**
 * Priority inside a stream:
 * 1. profile average for that stream (desc)
 * 2. general average (desc)
 * 3. younger student first (birthDate desc)
 * 4. studentId (asc)
 * Returns < 0 if `a` has higher priority than `b`.
 */
function comparePriority(
  a: StudentStage1State,
  b: StudentStage1State,
  optionId: number,
  profilesByOptionId: ReadonlyMap<number, PreOrientationProfile>,
): number {
  const pa = profileScoreForStream(a, optionId, profilesByOptionId);
  const pb = profileScoreForStream(b, optionId, profilesByOptionId);
  if (pa !== pb) return pb - pa;

  const ga = a.generalAverage ?? -Infinity;
  const gb = b.generalAverage ?? -Infinity;
  if (ga !== gb) return gb - ga;

  if (a.student.birthDate !== b.student.birthDate) {
    return a.student.birthDate > b.student.birthDate ? -1 : 1;
  }
  return a.student.id - b.student.id;
}

function runDeferredAcceptance(
  candidates: DeferredCandidate[],
  capacities: ReadonlyMap<number, number>,
  optionsById: ReadonlyMap<number, PreOrientationOption>,
  profilesByOptionId: ReadonlyMap<number, PreOrientationProfile>,
): {
  admittedByStream: Map<number, StudentStage1State[]>;
  placedByStudent: Map<number, { optionId: number; rejections: string[] }>;
  unplaced: DeferredCandidate[];
} {
  const admittedByStream = new Map<number, StudentStage1State[]>();
  const placedByStudent = new Map<number, { optionId: number; rejections: string[] }>();
  const queue: DeferredCandidate[] = [...candidates].sort((a, b) => a.state.student.id - b.state.student.id);
  const unplaced: DeferredCandidate[] = [];

  while (queue.length > 0) {
    const cand = queue.shift()!;
    if (cand.cursor >= cand.wishQueue.length) {
      unplaced.push(cand);
      continue;
    }

    const optionId = cand.wishQueue[cand.cursor]!;
    cand.cursor += 1;
    const cap = capacities.get(optionId) ?? 0;
    const optName = optionsById.get(optionId)?.nameAr ?? String(optionId);
    const wishRank = cand.state.student.wishes.find((w) => w.optionId === optionId)?.rank;
    const rankPrefix = wishRank ? `ر${wishRank} ` : '';

    if (cap <= 0) {
      cand.rejections.push(`${rankPrefix}${optName} (0 مقعد)`);
      queue.push(cand);
      continue;
    }

    const current = admittedByStream.get(optionId) ?? [];
    if (current.length < cap) {
      current.push(cand.state);
      admittedByStream.set(optionId, current);
      placedByStudent.set(cand.state.student.id, { optionId, rejections: cand.rejections });
      continue;
    }

    // Find lowest-priority admitted student (worst = max under comparePriority)
    let worstIdx = 0;
    for (let i = 1; i < current.length; i++) {
      if (comparePriority(current[i]!, current[worstIdx]!, optionId, profilesByOptionId) > 0) {
        worstIdx = i;
      }
    }
    const worst = current[worstIdx]!;

    if (comparePriority(cand.state, worst, optionId, profilesByOptionId) < 0) {
      current[worstIdx] = cand.state;
      placedByStudent.delete(worst.student.id);
      placedByStudent.set(cand.state.student.id, { optionId, rejections: cand.rejections });

      const candScore = profileScoreForStream(cand.state, optionId, profilesByOptionId);
      const worstScore = profileScoreForStream(worst, optionId, profilesByOptionId);
      const worstCand = candidates.find((c) => c.state.student.id === worst.student.id)!;
      const worstWishRank = worst.student.wishes.find((w) => w.optionId === optionId)?.rank;
      const worstPrefix = worstWishRank ? `ر${worstWishRank} ` : '';
      worstCand.rejections.push(
        `${worstPrefix}${optName} ممتلئة (آخر مقبول ${candScore.toFixed(2)} > ${worstScore.toFixed(2)})`,
      );
      queue.push(worstCand);
    } else {
      const worstScore = profileScoreForStream(worst, optionId, profilesByOptionId);
      const candScore = profileScoreForStream(cand.state, optionId, profilesByOptionId);
      cand.rejections.push(
        `${rankPrefix}${optName} ممتلئة (آخر مقبول ${worstScore.toFixed(2)} ≥ ${candScore.toFixed(2)})`,
      );
      queue.push(cand);
    }
  }

  return { admittedByStream, placedByStudent, unplaced };
}

export function distributeStage2(params: {
  states: StudentStage1State[];
  options: PreOrientationOption[];
  optionsById: ReadonlyMap<number, PreOrientationOption>;
  profilesByOptionId: ReadonlyMap<number, PreOrientationProfile>;
  settings: PreOrientationSettingsBody;
}): {
  outcomesByStudentId: Map<number, StudentDistributionOutcome>;
  streams: StreamDistributionSummary[];
  warnings: string[];
} {
  const { states, options, optionsById, profilesByOptionId, settings } = params;
  const presentLevelStreams = new Set(
    states.map((s) => `${s.student.levelCode}|${s.student.sourceStreamCode ?? ''}`),
  );
  const streamOptions = options.filter(
    (o) =>
      o.type === 'STREAM' &&
      (states.length === 0 || presentLevelStreams.has(`${o.levelCode}|${o.sourceStreamCode ?? ''}`)),
  );
  const warnings: string[] = [];

  const totalSeatsByStream = new Map<number, number>();
  for (const opt of streamOptions) {
    const cfg = settings.targetStreams[String(opt.id)];
    const raw = cfg ? cfg.classes * cfg.maxPerClass - cfg.reservedSeats : 0;
    totalSeatsByStream.set(opt.id, Math.max(0, raw));
  }

  const fixedByStream = new Map<number, StudentStage1State[]>();
  const outcomesByStudentId = new Map<number, StudentDistributionOutcome>();
  const invalidPlacementSet = new Set<number>();

  // 1. Fixed PLACEMENT overrides
  for (const st of states) {
    const ov = st.placementOverride;
    if (!ov) continue;
    const opt = ov.optionId !== null ? optionsById.get(ov.optionId) : undefined;
    if (!opt || !isOptionAllowedForStudent(opt, st.student)) {
      invalidPlacementSet.add(st.student.id);
      continue;
    }
    const outsideWishes = !st.student.wishes.some((w) => w.optionId === opt.id);
    const wishRank = st.student.wishes.find((w) => w.optionId === opt.id)?.rank ?? 0;
    if (opt.type === 'STREAM') {
      const list = fixedByStream.get(opt.id) ?? [];
      list.push(st);
      fixedByStream.set(opt.id, list);
    }
    const tag = outsideWishes ? ' «خارج الرغبات»' : '';
    outcomesByStudentId.set(st.student.id, {
      placementOutcome: 'PLACED',
      placedOptionId: opt.id,
      placedOptionNameAr: opt.nameAr,
      placedRound: 'FIXED',
      grantedWishRank: wishRank,
      placedByOverride: true,
      outsideWishes: st.proposal.outsideWishes || outsideWishes,
      distributionWhyAr: `تثبيت يدوي: ${opt.nameAr}${tag} (${ov.reasonAr})`,
      invalidPlacementOverride: false,
    });
  }

  const round1Capacities = new Map<number, number>();
  for (const opt of streamOptions) {
    const total = totalSeatsByStream.get(opt.id) ?? 0;
    const fixed = fixedByStream.get(opt.id)?.length ?? 0;
    if (fixed > total) {
      warnings.push(`تجاوز السعة في ${opt.nameAr}: المثبّتون ${fixed} من أصل ${total} مقعد`);
    }
    round1Capacities.set(opt.id, Math.max(0, total - fixed));
  }

  // 2. Partition remaining students
  const round1Candidates: DeferredCandidate[] = [];
  const noProposalCandidates: DeferredCandidate[] = [];

  for (const st of states) {
    if (outcomesByStudentId.has(st.student.id)) continue;

    // Vocational PROPOSAL override takes student out of stream distribution
    if (st.proposal.proposedByOverride && st.proposal.proposedOptionId !== null) {
      const propOpt = optionsById.get(st.proposal.proposedOptionId);
      if (propOpt && propOpt.type !== 'STREAM') {
        outcomesByStudentId.set(st.student.id, {
          placementOutcome: 'NOT_DISTRIBUTED',
          placedOptionId: null,
          placedOptionNameAr: null,
          placedRound: null,
          grantedWishRank: 0,
          placedByOverride: false,
          outsideWishes: st.proposal.outsideWishes,
          distributionWhyAr: `خارج التوزيع (توجيه مهني يدوي: ${propOpt.nameAr})`,
          invalidPlacementOverride: invalidPlacementSet.has(st.student.id),
        });
        continue;
      }
    }

    if (st.proposal.status !== 'CANDIDATE') {
      outcomesByStudentId.set(st.student.id, {
        placementOutcome: 'NOT_DISTRIBUTED',
        placedOptionId: null,
        placedOptionNameAr: null,
        placedRound: null,
        grantedWishRank: 0,
        placedByOverride: false,
        outsideWishes: st.proposal.outsideWishes,
        distributionWhyAr: st.proposal.proposalWhyAr,
        invalidPlacementOverride: invalidPlacementSet.has(st.student.id),
      });
      continue;
    }

    const satisfiedStreamIds = st.proposal.wishEvaluations
      .filter((w): w is WishEvaluation & { satisfied: true } => w.optionType === 'STREAM' && w.satisfied === true)
      .map((w) => w.optionId);

    const hasStreamProposalOverride =
      st.proposal.proposedByOverride &&
      st.proposal.proposedOptionId !== null &&
      optionsById.get(st.proposal.proposedOptionId)?.type === 'STREAM';

    if (hasStreamProposalOverride || satisfiedStreamIds.length > 0) {
      const wishQueue: number[] = [];
      if (hasStreamProposalOverride && st.proposal.proposedOptionId !== null) {
        wishQueue.push(st.proposal.proposedOptionId);
      }
      for (const id of satisfiedStreamIds) {
        if (!wishQueue.includes(id)) wishQueue.push(id);
      }
      round1Candidates.push({ state: st, wishQueue, cursor: 0, rejections: [] });
    } else {
      const streamWishIds = st.proposal.wishEvaluations
        .filter((w) => w.optionType === 'STREAM')
        .map((w) => w.optionId);
      noProposalCandidates.push({ state: st, wishQueue: streamWishIds, cursor: 0, rejections: [] });
    }
  }

  // 3. Round 1
  const r1 = runDeferredAcceptance(round1Candidates, round1Capacities, optionsById, profilesByOptionId);

  for (const [studentId, placed] of r1.placedByStudent.entries()) {
    const st = round1Candidates.find((c) => c.state.student.id === studentId)!.state;
    const opt = optionsById.get(placed.optionId)!;
    const wishRank = st.student.wishes.find((w) => w.optionId === opt.id)?.rank ?? 0;
    const parts = [...placed.rejections, `${wishRank ? `ر${wishRank} ` : ''}${opt.nameAr} مقبول (الدورة 1)`];
    outcomesByStudentId.set(studentId, {
      placementOutcome: 'PLACED',
      placedOptionId: opt.id,
      placedOptionNameAr: opt.nameAr,
      placedRound: 'ROUND_1',
      grantedWishRank: wishRank,
      placedByOverride: false,
      outsideWishes: st.proposal.outsideWishes && opt.id === st.proposal.proposedOptionId,
      distributionWhyAr: parts.join(' → '),
      invalidPlacementOverride: invalidPlacementSet.has(studentId),
    });
  }

  // 4. Round 2 on remaining seats (Round 1 placements are frozen)
  const round2Capacities = new Map<number, number>();
  for (const opt of streamOptions) {
    const r1Cap = round1Capacities.get(opt.id) ?? 0;
    const r1Used = r1.admittedByStream.get(opt.id)?.length ?? 0;
    round2Capacities.set(opt.id, Math.max(0, r1Cap - r1Used));
  }

  const round2Candidates: DeferredCandidate[] = [];
  for (const cand of r1.unplaced) {
    const tried = new Set(cand.wishQueue);
    const remainingStreamWishes = cand.state.proposal.wishEvaluations
      .filter((w) => w.optionType === 'STREAM' && !tried.has(w.optionId))
      .map((w) => w.optionId);
    round2Candidates.push({
      state: cand.state,
      wishQueue: remainingStreamWishes,
      cursor: 0,
      rejections: [...cand.rejections],
    });
  }
  for (const cand of noProposalCandidates) {
    round2Candidates.push(cand);
  }

  const r2 = runDeferredAcceptance(round2Candidates, round2Capacities, optionsById, profilesByOptionId);

  for (const [studentId, placed] of r2.placedByStudent.entries()) {
    const st = round2Candidates.find((c) => c.state.student.id === studentId)!.state;
    const opt = optionsById.get(placed.optionId)!;
    const wishRank = st.student.wishes.find((w) => w.optionId === opt.id)?.rank ?? 0;
    const parts = [...placed.rejections, `${wishRank ? `ر${wishRank} ` : ''}${opt.nameAr} مقبول (الدورة 2)`];
    outcomesByStudentId.set(studentId, {
      placementOutcome: 'PLACED',
      placedOptionId: opt.id,
      placedOptionNameAr: opt.nameAr,
      placedRound: 'ROUND_2',
      grantedWishRank: wishRank,
      placedByOverride: false,
      outsideWishes: st.proposal.outsideWishes && opt.id === st.proposal.proposedOptionId,
      distributionWhyAr: parts.join(' → '),
      invalidPlacementOverride: invalidPlacementSet.has(studentId),
    });
  }

  for (const cand of r2.unplaced) {
    const parts = [...cand.rejections, 'قائمة الانتظار'];
    outcomesByStudentId.set(cand.state.student.id, {
      placementOutcome: 'WAITING',
      placedOptionId: null,
      placedOptionNameAr: null,
      placedRound: null,
      grantedWishRank: 0,
      placedByOverride: false,
      outsideWishes: cand.state.proposal.outsideWishes,
      distributionWhyAr: parts.join(' → '),
      invalidPlacementOverride: invalidPlacementSet.has(cand.state.student.id),
    });
  }

  // 5. Per-stream summary
  const waitingIds = new Set(r2.unplaced.map((c) => c.state.student.id));
  const streams: StreamDistributionSummary[] = streamOptions.map((opt) => {
    const cfg = settings.targetStreams[String(opt.id)];
    const classes = cfg?.classes ?? 0;
    const maxPerClass = cfg?.maxPerClass ?? 0;
    const reservedSeats = cfg?.reservedSeats ?? 0;
    const seats = totalSeatsByStream.get(opt.id) ?? 0;
    const fixed = fixedByStream.get(opt.id) ?? [];
    const r1Admitted = r1.admittedByStream.get(opt.id) ?? [];
    const r2Admitted = r2.admittedByStream.get(opt.id) ?? [];
    const allAdmitted = [...fixed, ...r1Admitted, ...r2Admitted].sort((a, b) =>
      comparePriority(a, b, opt.id, profilesByOptionId),
    );
    const scores = allAdmitted
      .map((s) => profileScoreForStream(s, opt.id, profilesByOptionId))
      .filter((v) => Number.isFinite(v));
    const cutoff = scores.length > 0 ? Math.min(...scores) : null;

    const waitingForStream = states
      .filter(
        (s) =>
          waitingIds.has(s.student.id) &&
          s.student.wishes.some((w) => w.optionId === opt.id),
      )
      .map((s) => s.student.id)
      .sort((a, b) => a - b);

    return {
      optionId: opt.id,
      nameAr: opt.nameAr,
      levelCode: opt.levelCode,
      sourceStreamCode: opt.sourceStreamCode,
      classes,
      maxPerClass,
      reservedSeats,
      seats,
      fixedCount: fixed.length,
      admittedRound1Count: r1Admitted.length,
      admittedRound2Count: r2Admitted.length,
      totalAdmitted: allAdmitted.length,
      waitingCount: waitingForStream.length,
      overCapacity: fixed.length > seats,
      cutoff,
      admittedStudentIds: allAdmitted.map((s) => s.student.id),
      waitingStudentIds: waitingForStream,
    };
  });

  return { outcomesByStudentId, streams, warnings };
}
