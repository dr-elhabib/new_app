import type { PreOrientationSettingsBody, PreOrientationStudentStatus } from '../../schemas/pre-orientation';
import { isOptionAllowedForStudent } from './classify';
import { computeProfileAverage, computeProfileRanks } from './profiles';
import type {
  PreOrientationOption,
  PreOrientationOverride,
  PreOrientationProfile,
  PreOrientationStudent,
  WishEvaluation,
} from './types';

export interface ProposalOutcome {
  status: PreOrientationStudentStatus;
  missingInfo: string[];
  wishEvaluations: WishEvaluation[];
  profileAverages: Record<number, number | null>;
  profileRanks: Record<number, number | null>;
  proposedOptionId: number | null;
  proposedOptionNameAr: string | null;
  proposedByOverride: boolean;
  outsideWishes: boolean;
  proposalWhyAr: string;
  invalidProposalOverride: boolean;
}

const isVocational = (type: PreOrientationOption['type']) =>
  type === 'VOCATIONAL_EDUCATION' || type === 'VOCATIONAL_TRAINING';

function formatWishSegment(e: WishEvaluation, isProposed: boolean): string {
  if (isVocational(e.optionType)) {
    return `ر${e.rank} ${e.optionNameAr} (مهني)`;
  }
  if (e.profileAverage === null || e.threshold === null) {
    return `ر${e.rank} ${e.optionNameAr} (علامات ناقصة)`;
  }
  const op = e.satisfied ? '≥' : '<';
  const mark = e.satisfied ? '✓' : '✗';
  const suffix = isProposed ? ' ← المقترح' : '';
  return `ر${e.rank} ${e.optionNameAr} ${e.profileAverage.toFixed(2)} ${op} ${e.threshold.toFixed(2)} ${mark}${suffix}`;
}

export function proposeStudentStage1(params: {
  student: PreOrientationStudent;
  initialStatus: PreOrientationStudentStatus;
  initialMissingInfo: string[];
  marks: Readonly<Record<string, number | null>>;
  subjectNamesAr: Readonly<Record<string, string>>;
  settings: PreOrientationSettingsBody;
  optionsById: ReadonlyMap<number, PreOrientationOption>;
  profilesByOptionId: ReadonlyMap<number, PreOrientationProfile>;
  proposalOverride?: PreOrientationOverride;
}): ProposalOutcome {
  const {
    student,
    initialStatus,
    initialMissingInfo,
    marks,
    subjectNamesAr,
    settings,
    optionsById,
    profilesByOptionId,
    proposalOverride,
  } = params;

  const sortedWishes = [...student.wishes].sort((a, b) => a.rank - b.rank);
  const wishEvaluations: WishEvaluation[] = [];
  const profileAverages: Record<number, number | null> = {};
  let status = initialStatus;
  const missingInfo = [...initialMissingInfo];
  let proposedOptionId: number | null = null;

  if (status === 'CANDIDATE') {
    let blockedByUnknown = false;
    for (const wish of sortedWishes) {
      const option = optionsById.get(wish.optionId);
      if (!option) continue;

      if (isVocational(option.type)) {
        wishEvaluations.push({
          rank: wish.rank,
          optionId: option.id,
          optionNameAr: option.nameAr,
          optionType: option.type,
          profileAverage: null,
          threshold: null,
          satisfied: null,
          missingSubjects: [],
        });
        continue;
      }

      const profile = profilesByOptionId.get(option.id);
      const threshold = settings.targetStreams[String(option.id)]?.threshold ?? profile?.defaultThreshold ?? null;
      const computed = profile ? computeProfileAverage(profile, marks) : { value: null, missingSubjects: [] };
      profileAverages[option.id] = computed.value;

      if (computed.value === null || threshold === null) {
        wishEvaluations.push({
          rank: wish.rank,
          optionId: option.id,
          optionNameAr: option.nameAr,
          optionType: option.type,
          profileAverage: null,
          threshold,
          satisfied: null,
          missingSubjects: computed.missingSubjects,
        });
        if (proposedOptionId === null) {
          status = 'INCOMPLETE';
          blockedByUnknown = true;
          for (const code of computed.missingSubjects) {
            const label = subjectNamesAr[code] ?? code;
            if (!missingInfo.includes(label)) missingInfo.push(label);
          }
          if (!profile) missingInfo.push(`ملمح ${option.nameAr}`);
          break;
        }
        continue;
      }

      const satisfied = computed.value >= threshold;
      wishEvaluations.push({
        rank: wish.rank,
        optionId: option.id,
        optionNameAr: option.nameAr,
        optionType: option.type,
        profileAverage: computed.value,
        threshold,
        satisfied,
        missingSubjects: [],
      });

      if (satisfied && proposedOptionId === null) {
        proposedOptionId = option.id;
      }
    }

    if (blockedByUnknown) {
      proposedOptionId = null;
    }
  } else if (status === 'EXPECTED_LEAVE') {
    for (const wish of sortedWishes) {
      const option = optionsById.get(wish.optionId);
      if (!option) continue;
      wishEvaluations.push({
        rank: wish.rank,
        optionId: option.id,
        optionNameAr: option.nameAr,
        optionType: option.type,
        profileAverage: null,
        threshold: null,
        satisfied: null,
        missingSubjects: [],
      });
      if (isVocational(option.type) && proposedOptionId === null) {
        proposedOptionId = option.id;
      }
    }
  } else {
    // NO_WISHES, INCOMPLETE (missing general avg), EXPECTED_REPEAT, NO_STREAM_WISH
    for (const wish of sortedWishes) {
      const option = optionsById.get(wish.optionId);
      if (!option) continue;
      const profile = option.type === 'STREAM' ? profilesByOptionId.get(option.id) : undefined;
      const computed = profile ? computeProfileAverage(profile, marks) : { value: null, missingSubjects: [] };
      if (option.type === 'STREAM') profileAverages[option.id] = computed.value;
      wishEvaluations.push({
        rank: wish.rank,
        optionId: option.id,
        optionNameAr: option.nameAr,
        optionType: option.type,
        profileAverage: option.type === 'STREAM' ? computed.value : null,
        threshold: null,
        satisfied: null,
        missingSubjects: computed.missingSubjects,
      });
    }
  }

  let proposedByOverride = false;
  let outsideWishes = false;
  let invalidProposalOverride = false;

  if (proposalOverride) {
    const overrideOpt = proposalOverride.optionId !== null ? optionsById.get(proposalOverride.optionId) : undefined;
    if (overrideOpt && isOptionAllowedForStudent(overrideOpt, student)) {
      proposedOptionId = overrideOpt.id;
      proposedByOverride = true;
      outsideWishes = !sortedWishes.some((w) => w.optionId === overrideOpt.id);
      if (overrideOpt.type === 'STREAM' && profileAverages[overrideOpt.id] === undefined) {
        const profile = profilesByOptionId.get(overrideOpt.id);
        profileAverages[overrideOpt.id] = profile ? computeProfileAverage(profile, marks).value : null;
      }
    } else {
      invalidProposalOverride = true;
    }
  }

  const proposedOptionNameAr = proposedOptionId !== null ? (optionsById.get(proposedOptionId)?.nameAr ?? null) : null;
  const profileRanks = computeProfileRanks(profileAverages);

  let proposalWhyAr = '';
  if (proposedByOverride && proposedOptionNameAr) {
    const tag = outsideWishes ? ' «خارج الرغبات»' : '';
    proposalWhyAr = `تعديل يدوي: ${proposedOptionNameAr}${tag} (${proposalOverride!.reasonAr})`;
  } else if (status === 'NO_WISHES') {
    proposalWhyAr = 'لم يُسجّل رغبات';
  } else if (status === 'INCOMPLETE') {
    proposalWhyAr = `بيانات ناقصة: ${missingInfo.join('، ')}`;
  } else if (status === 'EXPECTED_REPEAT') {
    proposalWhyAr = 'مرشح للإعادة — لا يُقترح توجيه';
  } else if (status === 'EXPECTED_LEAVE') {
    proposalWhyAr = proposedOptionNameAr
      ? `مرشح للتسرب — اقتراح: ${proposedOptionNameAr}`
      : 'بلا اقتراح';
  } else if (status === 'NO_STREAM_WISH') {
    proposalWhyAr = 'رغبات مهنية فقط';
  } else {
    const segments = wishEvaluations.map((e) => formatWishSegment(e, e.optionId === proposedOptionId));
    if (proposedOptionId === null) segments.push('بلا اقتراح، يُحال إلى مقابلة');
    proposalWhyAr = segments.join(' · ');
  }

  return {
    status,
    missingInfo,
    wishEvaluations,
    profileAverages,
    profileRanks,
    proposedOptionId,
    proposedOptionNameAr,
    proposedByOverride,
    outsideWishes,
    proposalWhyAr,
    invalidProposalOverride,
  };
}
