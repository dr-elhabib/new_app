import type { DiagnosisGroup, Finding, ProposedGroup, ResolvedRule } from '../findings';

export type ProgressiveStation = 'T1' | 'T1T2';
export type ProgressiveOptionType = 'STREAM' | 'VOCATIONAL_EDUCATION' | 'VOCATIONAL_TRAINING';
export type ProgressiveStudentStatus =
  | 'CANDIDATE'
  | 'EXPECTED_REPEAT'
  | 'EXPECTED_LEAVE'
  | 'INCOMPLETE'
  | 'NO_WISHES';
export type ProgressivePlacementOutcome =
  | 'PLACED'
  | 'WAITING'
  | 'NOT_CANDIDATE'
  | 'UNCONFIGURED';
export type HandledState = 'NOT_HANDLED' | 'SCHEDULED' | 'HANDLED';
export type ProgressiveWishCompatibility = 'FULL' | 'PARTIAL' | 'NONE';

export interface ProgressiveWishChangeItem {
  rank: number;
  optionId: number;
}

export interface ProgressiveWishChange {
  id: number;
  studentId: number;
  before: ProgressiveWishChangeItem[];
  after: ProgressiveWishChangeItem[];
  source: string;
  reasonAr: string | null;
  changedAt: string;
}

export interface ProgressiveOption {
  id: number;
  levelCode: string;
  sourceStreamCode: string | null;
  type: ProgressiveOptionType;
  nameAr: string;
  orderIndex: number;
}

export interface ProgressiveProfileSubject {
  subjectCode: string;
  coefficient: number;
  threshold?: number | null;
}

export interface ProgressiveProfile {
  optionId: number;
  defaultThreshold: number;
  subjects: ProgressiveProfileSubject[];
}

export interface ProgressiveCurriculumItem {
  code: string;
  coefficient: number;
}

export interface ProgressiveBelowThresholdSubject {
  subjectCode: string;
  subjectNameAr: string;
  mark: number | null;
  threshold: number;
}

export interface ProgressiveWishEvaluation {
  rank: number;
  optionId: number;
  optionNameAr: string;
  optionType: ProgressiveOptionType;
  profileAverage: number | null;
  threshold: number | null;
  satisfied: boolean | null;
  compatibility: ProgressiveWishCompatibility | null;
  belowThresholdSubjects: ProgressiveBelowThresholdSubject[];
  missingSubjects: string[];
}

export interface ProgressiveStudentInput {
  id: number;
  nameAr: string;
  classId: number;
  classCode: string;
  levelCode: string;
  sourceStreamCode: string | null;
  birthDate: string;
  repeatCount: number;
  marks: Partial<Record<'T1' | 'T2', Record<string, number | null>>>;
  storedAverages: Partial<Record<'T1' | 'T2', { average: number; source: string }>>;
  wishes: Array<{ rank: number; optionId: number }>;
}

export interface ProgressiveStationInput {
  station: ProgressiveStation;
  schoolYearStartYear: number;
  generatedAt: string;
  subjectNamesAr: Record<string, string>;
  curriculum: Record<string, ProgressiveCurriculumItem[]>;
  options: ProgressiveOption[];
  profiles: ProgressiveProfile[];
  students: ProgressiveStudentInput[];
  admissionAverage?: number;
  maxAge?: number;
  maxRepeats?: number;
}

export interface ProgressivePointView {
  status: ProgressiveStudentStatus;
  generalAverage: number | null;
  subjectMarks?: Record<string, number | null>;
  wishes: ProgressiveWishEvaluation[];
  profileAverages: Record<number, number | null>;
  proposedOptionId: number | null;
  proposedOptionNameAr: string | null;
  placementOutcome: ProgressivePlacementOutcome;
  placedOptionId: number | null;
  placedOptionNameAr: string | null;
}

export interface ProgressiveEvaluatedStudent {
  studentId: number;
  nameAr: string;
  classId: number;
  classCode: string;
  levelCode: string;
  sourceStreamCode: string | null;
  point: ProgressivePointView;
}

export interface ProgressivePoint {
  station: ProgressiveStation;
  generatedAt: string;
  options: ProgressiveOption[];
  students: ProgressiveEvaluatedStudent[];
}

export interface ProgressiveOrientationInput {
  station: ProgressiveStation;
  current: ProgressivePoint;
  previous: ProgressivePoint | null;
  desireChanges: ProgressiveWishChange[];
  rules: ResolvedRule[];
  subjectNamesAr: Record<string, string>;
}

export interface ProgressiveMetricSet {
  proposalChanged: number | null;
  wishProfileDeltas: Record<number, number | null>;
  wishCompatibility: Record<number, number | null>;
  statusDowngrade: number | null;
  waiting: number | null;
  untappedProfileGap: number | null;
  persistentMissing: number | null;
  wishChanges: number;
}

export interface ProgressiveStudentRow {
  studentId: number;
  nameAr: string;
  classId: number;
  classCode: string;
  levelCode: string;
  sourceStreamCode: string | null;
  current: ProgressivePointView;
  previous: ProgressivePointView | null;
  arrival: boolean;
  wishChanges: ProgressiveWishChange[];
  laterWishChanges: ProgressiveWishChange[];
  metrics: ProgressiveMetricSet;
}

export interface ProgressiveOverview {
  compared: number;
  arrivals: number;
  departures: number;
  proposalChanged: number;
  toOtherStream: number;
  toNoProposal: number;
  toRepeatOrLeave: number;
  wishChangeCount: number;
}

export interface ProgressiveOrientationResult {
  station: ProgressiveStation;
  students: ProgressiveStudentRow[];
  departures: Array<{ studentId: number; nameAr: string; classCode: string }>;
  overview: ProgressiveOverview | null;
  movement: Array<{ fromNameAr: string | null; toNameAr: string | null; count: number }>;
  findings: Finding[];
  byDiagnosis: DiagnosisGroup[];
  proposedGroups: ProposedGroup[];
  warnings: string[];
}
