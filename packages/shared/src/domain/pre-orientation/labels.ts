import type {
  OrientationOptionType,
  OrientationOverridePhase,
  OrientationStation,
  PreOrientationStudentStatus,
} from '../../schemas/pre-orientation';
import { formatLevelAr, formatStreamAr } from '../classes';
import type { PlacementOutcome } from './types';

export const PRE_ORIENTATION_STATUS_AR: Record<PreOrientationStudentStatus, string> = {
  CANDIDATE: 'مترشح',
  NO_WISHES: 'دون رغبات',
  INCOMPLETE: 'بيانات ناقصة',
  EXPECTED_REPEAT: 'إعادة متوقعة',
  EXPECTED_LEAVE: 'مغادرة متوقعة',
  NO_STREAM_WISH: 'دون رغبة في شعبة',
};

export const PLACEMENT_OUTCOME_AR: Record<PlacementOutcome, string> = {
  PLACED: 'موجّه',
  WAITING: 'في الانتظار',
  NOT_DISTRIBUTED: 'خارج التوزيع',
};

export const ORIENTATION_STATION_AR: Record<OrientationStation, string> = {
  T1: 'ف1 — الفصل الأول',
  T1T2: 'ف2 — الفصلان الأول والثاني',
};

export const ORIENTATION_OPTION_TYPE_AR: Record<OrientationOptionType, string> = {
  STREAM: 'شعبة',
  VOCATIONAL_EDUCATION: 'التعليم المهني',
  VOCATIONAL_TRAINING: 'التكوين المهني',
};

export const OVERRIDE_PHASE_AR: Record<OrientationOverridePhase, string> = {
  PROPOSAL: 'الاقتراح',
  PLACEMENT: 'التوزيع',
  STATUS: 'الحالة',
};

/** «رابعة متوسط» or «أولى ثانوي — جذع مشترك علوم وتكنولوجيا». */
export function orientationLevelLabelAr(levelCode: string, sourceStreamCode: string | null): string {
  const level = formatLevelAr(levelCode);
  return sourceStreamCode ? `${level} — ${formatStreamAr(sourceStreamCode)}` : level;
}
