import { z } from 'zod';
import type { RuleTarget } from '../domain/findings';
import type { TermReadinessItem } from '../domain/term-analysis/readiness';
import type { TermAnalysisResult, TermKey } from '../domain/term-analysis/types';

/** The term-analysis API (`/analyses/term-analysis`). */

export const termKeySchema = z.enum(['T1', 'T2', 'T3', 'ANNUAL']);
export const termAnalysisQuerySchema = z.object({
  term: termKeySchema.default('T1'),
  run: z.enum(['true', 'false', '1', '0']).optional(),
});
export const termAnalysisSaveSchema = z.object({ term: termKeySchema });
export const termAnalysisGroupSchema = z.object({ term: termKeySchema, ruleId: z.number().int().positive() });
/** `clientSubmissionId` makes a retried request return the first interview instead of planning a second. */
export const termAnalysisInterviewSchema = termAnalysisGroupSchema.extend({
  studentId: z.number().int().positive(),
  clientSubmissionId: z.string().uuid(),
});
export const termAnalysisFollowUpSchema = termAnalysisGroupSchema.extend({
  studentId: z.number().int().positive(),
});

export type TermAnalysisQuery = z.infer<typeof termAnalysisQuerySchema>;
export type TermAnalysisSaveInput = z.infer<typeof termAnalysisSaveSchema>;
export type TermAnalysisGroupInput = z.infer<typeof termAnalysisGroupSchema>;
export type TermAnalysisInterviewInput = z.infer<typeof termAnalysisInterviewSchema>;
export type TermAnalysisFollowUpInput = z.infer<typeof termAnalysisFollowUpSchema>;

export interface TermYearOverYearLevel {
  levelCode: string;
  currentAverage: number | null;
  previousAverage: number | null;
  averageDelta: number | null;
  currentPassRate: number | null;
  previousPassRate: number | null;
  passRateDelta: number | null;
}

export interface TermYearOverYearView {
  previousYearLabel: string;
  savedAt: string;
  establishment: {
    currentAverage: number | null;
    previousAverage: number | null;
    averageDelta: number | null;
    currentPassRate: number | null;
    previousPassRate: number | null;
    passRateDelta: number | null;
  };
  levels: TermYearOverYearLevel[];
}

export interface TermSnapshotSummary {
  id: number;
  savedAt: string;
  average: number | null;
  passRate: number | null;
  headcount: number;
  findingsCount: number;
}

export interface TermSnapshotDiff {
  previousSavedAt: string;
  averageDelta: number | null;
  passRateDelta: number | null;
  headcountDelta: number;
  findingsDelta: number;
  addedFindings: number;
  removedFindings: number;
}

export interface TermAnalysisResponse {
  term: TermKey;
  readiness: TermReadinessItem[];
  /** Live for the current year; the saved copy for a past year; null while readiness blocks. */
  result: TermAnalysisResult | null;
  saved: { savedAt: string; stale: boolean } | null;
  rules: Array<{ id: number; target: RuleTarget; textAr: string; diagnosisId: number; proposeGroup: boolean }>;
  /** Comparison against the same term in the previous school year when a saved copy exists. */
  yearOverYear: TermYearOverYearView | null;
  /** Saved copies for this term (newest first). */
  history: TermSnapshotSummary[];
  /** Diff between the latest saved copy and the immediately preceding saved copy. */
  diffWithPrevious: TermSnapshotDiff | null;
  /** Existing interviews/follow-ups keyed by `${studentId}:${diagnosisId}`. */
  handledLinks?: Record<string, { interviewId?: number; followUpId?: number }>;
  /** Guidance groups already created from proposed groups, keyed by `ruleId`. */
  createdGroups?: Record<string, number>;
}
