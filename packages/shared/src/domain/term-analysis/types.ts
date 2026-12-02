import type { BandKey } from '../../schemas/analysis-cards';
import type { DiagnosisGroup, Finding, ProposedGroup } from '../findings';
import type { StoredTermAverage, TermAverageSource } from '../term-average';

/** The term analysis (TERM_ANALYSIS, spec docs/analyses/term-analysis-scenario.md). */

export type TermKey = 'T1' | 'T2' | 'T3' | 'ANNUAL';
export type SchoolTerm = 'T1' | 'T2' | 'T3';

/** How a term is named on screens and reports. */
export const TERM_KEY_AR: Record<TermKey, string> = {
  T1: 'الفصل الأول',
  T2: 'الفصل الثاني',
  T3: 'الفصل الثالث',
  ANNUAL: 'السنوي',
};

export interface TermAnalysisInput {
  term: TermKey;
  subjectNamesAr: Record<string, string>;
  classes: Array<{ id: number; code: string; levelCode: string; streamCode: string | null }>;
  /** Key `${levelCode}|${streamCode ?? ''}` → the subjects of that curriculum with their coefficients. */
  curriculum: Record<string, Array<{ code: string; coefficient: number }>>;
  students: Array<{
    id: number;
    nameAr: string;
    classId: number;
    sex: 'M' | 'F';
    repeating: boolean;
    marks: Partial<Record<SchoolTerm, Record<string, number | null>>>;
    storedAverages: Partial<Record<SchoolTerm, StoredTermAverage>>;
  }>;
  /** This year: who teaches which subject in which classes. */
  professorClasses: Array<{ professorId: number; nameAr: string; subjectCode: string; classIds: number[] }>;
}

export interface TermAnalysisOptions {
  /** A change of at least this many points puts a student in the declines / improvements lists. */
  progressThreshold: number;
}

export const DEFAULT_TERM_ANALYSIS_OPTIONS: TermAnalysisOptions = { progressThreshold: 2 };

export type BandCounts = Record<BandKey, { count: number; pct: number }>;

export interface GroupStats {
  headcount: number;
  /** Students with a value for the term: the denominator of every rate. */
  withAverage: number;
  average: number | null;
  highest: number | null;
  lowest: number | null;
  passCount: number;
  passRate: number | null;
  below10Count: number;
  repeaters: number;
  bands: BandCounts;
  previousAverage: number | null;
  progress: number | null;
}

export interface SubjectStats {
  subjectCode: string;
  nameAr: string;
  /** null = school-wide. */
  levelCode: string | null;
  count: number;
  mean: number | null;
  passRate: number | null;
  bands: BandCounts;
  rankInLevel: number | null;
  previousMean: number | null;
  progress: number | null;
}

export interface StudentLine {
  studentId: number;
  nameAr: string;
  classId: number;
  average: number | null;
  source: TermAverageSource | null;
  complete: boolean;
  computed: number | null;
  mismatch: boolean;
  previousAverage: number | null;
  progress: number | null;
  ranks: { class: number | null; level: number | null; stream: number | null; school: number | null };
  marks: Array<{ subjectCode: string; mark: number | null; previous: number | null; delta: number | null }>;
}

export interface StudentDelta {
  studentId: number;
  nameAr: string;
  classId: number;
  previous: number;
  current: number;
  delta: number;
}

export interface TermAnalysisResult {
  term: TermKey;
  establishment: GroupStats & { byGender: Record<'M' | 'F', GroupStats> };
  levels: Array<GroupStats & { levelCode: string }>;
  streams: Array<GroupStats & { levelCode: string; streamCode: string; rankInLevel: number | null }>;
  classes: Array<
    GroupStats & { classId: number; code: string; levelCode: string; streamCode: string | null; rankInLevel: number | null }
  >;
  subjects: SubjectStats[];
  students: StudentLine[];
  /** null in T1 and in the annual view (no previous term). */
  progress: { declined: StudentDelta[]; improved: StudentDelta[] } | null;
  mismatches: Array<{ studentId: number; nameAr: string; official: number; computed: number }>;
  excluded: { noAverage: number[]; incompleteAverage: number[] };
  findings: Finding[];
  byDiagnosis: DiagnosisGroup[];
  proposedGroups: ProposedGroup[];
}
