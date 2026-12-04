import type {
  OrientationOptionType,
  OrientationOverridePhase,
  OrientationStation,
  PreOrientationSettingsBody,
  PreOrientationStudentStatus,
} from '../../schemas/pre-orientation';
import type { DiagnosisGroup, Finding, ProposedGroup, ResolvedRule } from '../findings';
import type { StoredTermAverage } from '../term-average';

export type PlacementRound = 'FIXED' | 'ROUND_1' | 'ROUND_2';
export type PlacementOutcome = 'PLACED' | 'WAITING' | 'NOT_DISTRIBUTED';

export interface PreOrientationOption {
  id: number;
  levelCode: string;
  sourceStreamCode: string | null;
  type: OrientationOptionType;
  nameAr: string;
  orderIndex: number;
}

export interface PreOrientationProfile {
  optionId: number;
  defaultThreshold: number;
  subjects: Array<{ subjectCode: string; coefficient: number }>;
}

export interface PreOrientationWish {
  rank: number;
  optionId: number;
}

export interface PreOrientationStudent {
  id: number;
  nameAr: string;
  classId: number;
  classCode: string;
  levelCode: string;
  sourceStreamCode: string | null;
  birthDate: string;
  /** Repeats BEFORE this school year. */
  repeatCount: number;
  marks: Partial<Record<'T1' | 'T2', Record<string, number | null>>>;
  storedAverages: Partial<Record<'T1' | 'T2', StoredTermAverage>>;
  wishes: PreOrientationWish[];
}

export interface PreOrientationOverride {
  studentId: number;
  phase: OrientationOverridePhase;
  optionId: number | null;
  reasonAr: string;
}

export interface PreOrientationInput {
  station: OrientationStation;
  schoolYearStartYear: number;
  subjectNamesAr: Record<string, string>;
  curriculum: Record<string, Array<{ code: string; coefficient: number }>>;
  options: PreOrientationOption[];
  profiles: PreOrientationProfile[];
  settings: PreOrientationSettingsBody;
  students: PreOrientationStudent[];
  overrides: PreOrientationOverride[];
  rules?: ResolvedRule[];
}

export interface WishEvaluation {
  rank: number;
  optionId: number;
  optionNameAr: string;
  optionType: OrientationOptionType;
  profileAverage: number | null;
  threshold: number | null;
  satisfied: boolean | null;
  missingSubjects: string[];
}

export interface StudentOrientationRow {
  studentId: number;
  nameAr: string;
  classId: number;
  classCode: string;
  levelCode: string;
  sourceStreamCode: string | null;
  ageAtReference: number;
  repeatCount: number;
  generalAverage: number | null;
  status: PreOrientationStudentStatus;
  statusOverridden: boolean;
  missingInfo: string[];
  wishEvaluations: WishEvaluation[];
  profileAverages: Record<number, number | null>;
  profileRanks: Record<number, number | null>;
  proposedOptionId: number | null;
  proposedOptionNameAr: string | null;
  proposedByOverride: boolean;
  outsideWishes: boolean;
  proposalWhyAr: string;
  placementOutcome: PlacementOutcome;
  placedOptionId: number | null;
  placedOptionNameAr: string | null;
  placedRound: PlacementRound | null;
  grantedWishRank: number;
  placedByOverride: boolean;
  distributionWhyAr: string;
  invalidOverrides: Array<{ phase: OrientationOverridePhase; reason: string }>;
}

export interface StreamDistributionSummary {
  optionId: number;
  nameAr: string;
  levelCode: string;
  sourceStreamCode: string | null;
  classes: number;
  maxPerClass: number;
  reservedSeats: number;
  seats: number;
  fixedCount: number;
  admittedRound1Count: number;
  admittedRound2Count: number;
  totalAdmitted: number;
  waitingCount: number;
  overCapacity: boolean;
  cutoff: number | null;
  admittedStudentIds: number[];
  waitingStudentIds: number[];
}

export type PreOrientationStatusCounts = Record<PreOrientationStudentStatus, number> & {
  total: number;
  placed: number;
  waiting: number;
};

export interface PreOrientationResult {
  station: OrientationStation;
  referenceDate: string;
  students: StudentOrientationRow[];
  streams: StreamDistributionSummary[];
  statusCounts: PreOrientationStatusCounts;
  findings: Finding[];
  byDiagnosis: DiagnosisGroup[];
  proposedGroups: ProposedGroup[];
  warnings: string[];
}
