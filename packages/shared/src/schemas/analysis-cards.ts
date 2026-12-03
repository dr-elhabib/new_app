import type { Finding } from '../domain/findings';
import type { TermAnalysisResult, TermKey } from '../domain/term-analysis/types';

export type CardScope = 'STUDENT' | 'CLASS' | 'LEVEL' | 'SUBJECT' | 'SPECIALTY' | 'ESTABLISHMENT';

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
  specialties: Record<number, EntityCard>;
  establishment: EntityCard;
}

// ---- Part data: GRADES ----

// Class / Level / Specialty / Establishment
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

export interface PastSchoolingPartData {
  findings: Array<{ diagnosisTitleAr: string; whyAr: string }>;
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
}

export interface TermResultsPartData {
  rows: TermResultRow[];
}

// ---- Compute input and producer contract ----

export interface CardComputeInput {
  subjectNamesAr: Record<string, string>;
  classes: Array<{
    id: number;
    label: string;
    levelId: number;
    levelLabel: string;
    specialtyId: number | null;
    specialtyLabel: string | null;
    isSecondary: boolean;
  }>;
  students: Array<{
    id: number;
    nameAr: string;
    classId: number;
    marksByTerm: Record<'T1' | 'T2' | 'T3', Record<string, number | null>>;
  }>;
  findings: Finding[];
  /** The saved term analyses of the year, by term (absent = not saved). */
  termResults?: Partial<Record<TermKey, TermAnalysisResult>>;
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
  specialties?: Record<number, CardPart>;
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
