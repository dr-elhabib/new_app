import type {
  OrganizationResult,
  OrganizationStation,
  PromotionStatus,
} from '../domain/educational-organization/types';
import type { Finding } from '../domain/findings';
import type { PlacementOutcome, PreOrientationResult } from '../domain/pre-orientation/types';
import type {
  HandledState,
  ProgressiveOrientationResult,
} from '../domain/progressive-orientation/types';
import type { TermAnalysisResult, TermKey } from '../domain/term-analysis/types';
import type { OrientationStation, PreOrientationStudentStatus } from './pre-orientation';

export type CardScope = 'STUDENT' | 'CLASS' | 'LEVEL' | 'SUBJECT' | 'STREAM' | 'ESTABLISHMENT';

export type BandKey = '18_20' | '16_18' | '14_16' | '12_14' | '10_12' | 'lt_10';

/** Shared grade-bucket thresholds. Lower bound exclusive, upper bound inclusive
 *  (the lowest band, `lt_10`, also includes 0). Ordered from highest to lowest. */
export const GRADE_BANDS: ReadonlyArray<{ key: BandKey; min: number; max: number }> = [
  { key: '18_20', min: 18, max: 20.01 },
  { key: '16_18', min: 16, max: 18 },
  { key: '14_16', min: 14, max: 16 },
  { key: '12_14', min: 12, max: 14 },
  { key: '10_12', min: 10, max: 12 },
  { key: 'lt_10', min: 0, max: 10 },
];

/** Maps a mark to its band. Marks above 20 fall in the top band; marks at or
 *  below 10 fall in `lt_10`. */
export function bandOf(mark: number): BandKey {
  for (const band of GRADE_BANDS) {
    if (band.key === 'lt_10') break;
    if (mark > band.min) return band.key;
  }
  return 'lt_10';
}

export interface CardPart {
  key: string;
  titleAr: string;
  order: number;
  data: unknown;
}

export interface EntityCard {
  label: string;
  classId?: number;
  classLabel?: string;
  parts: CardPart[];
}

export interface AnalysisCardDataset {
  computedAt: string;
  students: Record<number, EntityCard>;
  classes: Record<number, EntityCard>;
  levels: Record<number, EntityCard>;
  subjects: Record<string, EntityCard>;
  streams: Record<number, EntityCard>;
  establishment: EntityCard;
}

// ---- Part data: GRADES ----

// Class / Level / Stream / Establishment
export interface AggregatedGradesData {
  overallAverage: number | null;
  totalStudents: number;
  achieversCount: number;
  subjects: Array<{
    subjectCode: string;
    nameAr: string;
    subjectAverage: number | null;
    bands: Record<BandKey, { count: number; pct: number }>;
  }>;
}

// Student
export interface StudentGradesData {
  subjects: Array<{
    subjectCode: string;
    nameAr: string;
    marks: Record<string, number | null>;
    average: number | null;
  }>;
  generalAverage: number | null;
}

// Subject: per-class breakdown of one subject
export interface SubjectGradesData {
  subjectCode: string;
  nameAr: string;
  classes: Array<{
    classId: number;
    classLabel: string;
    levelLabel: string;
    studentCount: number;
    average: number | null;
    bands: Record<BandKey, { count: number; pct: number }>;
  }>;
}

// ---- Part data: CASEWORK_SUMMARY ----

export interface CaseworkSummaryPartData {
  interviewsTotal: number;
  interviewsDone: number;
  interviewsScheduled: number;
  interviewsInProgress: number;
  interviewsCancelled: number;
  followUpsTotal: number;
  followUpsOpen: number;
  followUpsResolved: number;
  followUpsReferred: number;
}

// ---- Part data: PAST_SCHOOLING ----

export interface CardDiagnosisItem {
  diagnosisTitleAr: string;
  whyAr: string;
}

export interface PastSchoolingPartData {
  findings: CardDiagnosisItem[];
  diagnosisCount: number;
}

// ---- Part data: TERM_RESULTS ----

/** Gender-specific group metrics stored on the establishment's TERM_RESULTS row. */
export interface TermResultGenderStats {
  headcount: number;
  withAverage: number;
  average: number | null;
  passCount: number;
  passRate: number | null;
  below10Count: number;
  repeaters: number;
  highest: number | null;
  lowest: number | null;
}

/** One saved term of the term analysis for an entity; rank is within the class (student) or level (class, stream). */
export interface TermResultRow {
  term: TermKey;
  average: number | null;
  passRate: number | null;
  rank: number | null;
  progress: number | null;
  headcount?: number;
  withAverage?: number;
  passCount?: number;
  below10Count?: number;
  repeaters?: number;
  highest?: number | null;
  lowest?: number | null;
  bands?: Record<BandKey, { count: number; pct: number }>;
  ranks?: { class: number | null; level: number | null; stream: number | null; school: number | null };
  subjects?: Array<{
    subjectCode: string;
    nameAr: string;
    mark: number | null;
    previous: number | null;
    delta: number | null;
  }>;
  groupSubjects?: Array<{
    subjectCode: string;
    nameAr: string;
    count: number;
    mean: number | null;
    passRate: number | null;
    rank: number | null;
    progress: number | null;
  }>;
  byGender?: { M: TermResultGenderStats; F: TermResultGenderStats };
  diagnoses?: CardDiagnosisItem[];
}

export interface TermResultsPartData {
  rows: TermResultRow[];
}

/** One station of a student's pre-orientation, as finalized. */
export interface OrientationStudentStation {
  station: OrientationStation;
  status: PreOrientationStudentStatus;
  statusOverridden: boolean;
  generalAverage: number | null;
  wishes: Array<{ rank: number; optionNameAr: string; profileAverage: number | null; satisfied: boolean | null }>;
  proposedOptionNameAr: string | null;
  proposedByOverride: boolean;
  outsideWishes: boolean;
  proposalWhyAr: string;
  placementOutcome: PlacementOutcome;
  placedOptionNameAr: string | null;
  placedByOverride: boolean;
  grantedWishRank: number;
  diagnoses?: CardDiagnosisItem[];
}

/** One station of a group of students: counts per status and per placed option. */
export interface OrientationGroupStation {
  station: OrientationStation;
  total: number;
  byStatus: Record<PreOrientationStudentStatus, number>;
  placed: number;
  waiting: number;
  byPlacedOption: Array<{ nameAr: string; count: number }>;
  diagnoses?: CardDiagnosisItem[];
}

/** ORIENTATION card part: the latest finalized pre-orientation, per station. */
export type OrientationPartData =
  | { kind: 'STUDENT'; stations: OrientationStudentStation[] }
  | { kind: 'GROUP'; stations: OrientationGroupStation[] };

// ---- Part data: PROGRESSIVE ----

export interface ProgressiveStudentFindingItem {
  diagnosisTitleAr: string;
  whyAr: string;
  handled: HandledState;
}

export interface ProgressiveStudentStation {
  station: OrientationStation;
  finalizedAt: string;
  previousProposedOptionNameAr: string | null;
  proposedOptionNameAr: string | null;
  previousPlacedOptionNameAr: string | null;
  placedOptionNameAr: string | null;
  wish1ProfileDelta: number | null;
  wishChanges: number;
  findings: ProgressiveStudentFindingItem[];
}

export interface ProgressiveGroupStation {
  station: OrientationStation;
  finalizedAt: string;
  compared: number;
  proposalChanged: number;
  handledCount: number;
  notHandledCount: number;
  byDiagnosis: Array<{ diagnosisTitleAr: string; count: number }>;
  diagnoses?: CardDiagnosisItem[];
}

/** PROGRESSIVE card part: the latest finalized progressive orientation, per station. */
export type ProgressivePartData =
  | { kind: 'STUDENT'; stations: ProgressiveStudentStation[] }
  | { kind: 'GROUP'; stations: ProgressiveGroupStation[] };

// ---- Part data: EDUCATIONAL_ORGANIZATION ----

export interface OrganizationStudentStation {
  station: OrganizationStation;
  status: PromotionStatus;
  statusAr: string;
  statusOverridden: boolean;
  average: number | null;
  whyAr: string;
  diagnoses: CardDiagnosisItem[];
}

export interface OrganizationClassStation {
  station: OrganizationStation;
  registered: number;
  pass: number;
  repeat: number;
  leave: number;
  unknown: number;
  passRate: number | null;
  repeatRate: number | null;
  leaveRate: number | null;
  passersAverage: number | null;
  diagnoses: CardDiagnosisItem[];
}

export interface OrganizationLevelStation {
  station: OrganizationStation;
  headcount: number;
  groupsNeeded: number;
  approvedGroups: number;
  averagePerGroup: number | null;
  difference: number;
  proposedNew: number;
  keptNew: number;
  diagnoses: CardDiagnosisItem[];
}

export interface OrganizationStreamStation extends OrganizationLevelStation {
  flowsIn: number;
  flowsOut: number;
}

export interface OrganizationEstablishmentStation {
  station: OrganizationStation;
  registered: number;
  headcount: number;
  groupsNeeded: number;
  approvedGroups: number;
  proposedNew: number;
  keptNew: number;
  rooms: number | null;
  roomShortfall: number;
  warningsCount: number;
}

export type OrganizationPartData =
  | { kind: 'STUDENT'; stations: OrganizationStudentStation[] }
  | { kind: 'CLASS'; stations: OrganizationClassStation[] }
  | { kind: 'LEVEL'; stations: OrganizationLevelStation[] }
  | { kind: 'STREAM'; stations: OrganizationStreamStation[] }
  | { kind: 'ESTABLISHMENT'; stations: OrganizationEstablishmentStation[] };

// ---- Compute input and producer contract ----

export interface CardComputeInput {
  subjectNamesAr: Record<string, string>;
  classes: Array<{
    id: number;
    label: string;
    levelId: number;
    levelLabel: string;
    streamId: number | null;
    streamLabel: string | null;
    isSecondary: boolean;
  }>;
  students: Array<{
    id: number;
    nameAr: string;
    classId: number;
    marksByTerm: Record<'T1' | 'T2' | 'T3', Record<string, number | null>>;
  }>;
  findings: Finding[];
  /** The latest finalized pre-orientation of the year, by station (absent = never finalized). */
  orientation?: Partial<Record<OrientationStation, PreOrientationResult>>;
  /** The latest finalized progressive orientation of the year, by station (absent = never finalized). */
  progressive?: Partial<
    Record<
      OrientationStation,
      {
        result: ProgressiveOrientationResult;
        handled: Record<string, HandledState>;
        finalizedAt: string;
      }
    >
  >;
  /** The saved term analyses of the year, by term (absent = not saved). */
  termResults?: Partial<Record<TermKey, TermAnalysisResult>>;
  /** The saved educational organization snapshots of the year, by station. */
  organization?: Partial<Record<OrganizationStation, OrganizationResult>>;
  interviews?: Array<{
    id: number;
    status: 'SCHEDULED' | 'IN_PROGRESS' | 'DONE' | 'CANCELLED';
    studentIds: number[];
  }>;
  followUps?: Array<{
    id: number;
    status: 'OPEN' | 'RESOLVED' | 'REFERRED';
    studentIds: number[];
  }>;
}

export interface PartsByEntity {
  students?: Record<number, CardPart>;
  classes?: Record<number, CardPart>;
  levels?: Record<number, CardPart>;
  subjects?: Record<string, CardPart>;
  streams?: Record<number, CardPart>;
  establishment?: CardPart;
}

export interface CardPartProducer {
  key: string;
  titleAr: string;
  scopes: CardScope[];
  order: number;
  produce(input: CardComputeInput): PartsByEntity;
}

export interface CardSnapshotResponse {
  computedAt: string | null;
  dataset: AnalysisCardDataset | null;
}
