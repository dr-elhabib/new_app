import type {
  LevelStreamRuleSettings,
  PreOrientationSettingsBody,
  PreOrientationStudentStatus,
} from '../../schemas/pre-orientation';
import type { PreOrientationOption, PreOrientationOverride, PreOrientationStudent } from './types';

export interface ClassificationOutcome {
  status: PreOrientationStudentStatus;
  statusOverridden: boolean;
  missingInfo: string[];
  invalidStatusOverride: boolean;
}

const DEFAULT_LEVEL_RULE: LevelStreamRuleSettings = {
  admissionAverage: 10,
  maxAge: 99,
  maxRepeats: 99,
};

export function levelStreamKey(levelCode: string, sourceStreamCode: string | null): string {
  return `${levelCode}|${sourceStreamCode ?? ''}`;
}

export function isOptionAllowedForStudent(
  option: PreOrientationOption,
  student: PreOrientationStudent,
): boolean {
  return (
    option.levelCode === student.levelCode &&
    (option.sourceStreamCode ?? null) === (student.sourceStreamCode ?? null)
  );
}

/**
 * Stage 0 classification before any proposal:
 * - NO_WISHES: no desires
 * - INCOMPLETE: general average unknown
 * - EXPECTED_REPEAT / EXPECTED_LEAVE: generalAverage < admissionAverage (unless STATUS overridden)
 * - NO_STREAM_WISH: average >= admissionAverage (or promoted) but only vocational wishes
 * - CANDIDATE: eligible for Stage 1
 */
export function classifyStudentStage0(params: {
  student: PreOrientationStudent;
  generalAverage: number | null;
  ageAtReference: number;
  settings: PreOrientationSettingsBody;
  optionsById: ReadonlyMap<number, PreOrientationOption>;
  statusOverride?: PreOrientationOverride;
}): ClassificationOutcome {
  const { student, generalAverage, ageAtReference, settings, optionsById, statusOverride } = params;
  const hasStatusOverride = statusOverride !== undefined;

  if (student.wishes.length === 0) {
    return {
      status: 'NO_WISHES',
      statusOverridden: false,
      missingInfo: [],
      invalidStatusOverride: hasStatusOverride,
    };
  }

  if (generalAverage === null) {
    return {
      status: 'INCOMPLETE',
      statusOverridden: false,
      missingInfo: ['المعدل العام'],
      invalidStatusOverride: hasStatusOverride,
    };
  }

  const rule = settings.levelStreamRules[levelStreamKey(student.levelCode, student.sourceStreamCode)] ?? DEFAULT_LEVEL_RULE;
  const hasStreamWish = student.wishes.some((w) => optionsById.get(w.optionId)?.type === 'STREAM');

  if (generalAverage < rule.admissionAverage) {
    const canRepeat = ageAtReference <= rule.maxAge && student.repeatCount < rule.maxRepeats;
    if (hasStatusOverride) {
      return {
        status: hasStreamWish ? 'CANDIDATE' : 'NO_STREAM_WISH',
        statusOverridden: true,
        missingInfo: [],
        invalidStatusOverride: false,
      };
    }
    return {
      status: canRepeat ? 'EXPECTED_REPEAT' : 'EXPECTED_LEAVE',
      statusOverridden: false,
      missingInfo: [],
      invalidStatusOverride: false,
    };
  }

  if (!hasStreamWish) {
    return {
      status: 'NO_STREAM_WISH',
      statusOverridden: false,
      missingInfo: [],
      invalidStatusOverride: hasStatusOverride,
    };
  }

  return {
    status: 'CANDIDATE',
    statusOverridden: false,
    missingInfo: [],
    invalidStatusOverride: hasStatusOverride,
  };
}
