import { z } from 'zod';
import type { RuleTarget } from '../domain/findings';
import type { TermReadinessItem } from '../domain/term-analysis/readiness';
import type { TermAnalysisResult, TermKey } from '../domain/term-analysis/types';

/** The term-analysis API (`/analyses/term-analysis`). */

export const termKeySchema = z.enum(['T1', 'T2', 'T3', 'ANNUAL']);
export const termAnalysisQuerySchema = z.object({ term: termKeySchema.default('T1') });
export const termAnalysisSaveSchema = z.object({ term: termKeySchema });
export const termAnalysisGroupSchema = z.object({ term: termKeySchema, ruleId: z.number().int().positive() });
/** `clientSubmissionId` makes a retried request return the first interview instead of planning a second. */
export const termAnalysisInterviewSchema = termAnalysisGroupSchema.extend({
  studentId: z.number().int().positive(),
  clientSubmissionId: z.string().uuid(),
});

export type TermAnalysisQuery = z.infer<typeof termAnalysisQuerySchema>;
export type TermAnalysisSaveInput = z.infer<typeof termAnalysisSaveSchema>;
export type TermAnalysisGroupInput = z.infer<typeof termAnalysisGroupSchema>;
export type TermAnalysisInterviewInput = z.infer<typeof termAnalysisInterviewSchema>;

export interface TermAnalysisResponse {
  term: TermKey;
  readiness: TermReadinessItem[];
  /** Live for the current year; the saved copy for a past year; null while readiness blocks. */
  result: TermAnalysisResult | null;
  saved: { savedAt: string; stale: boolean } | null;
  rules: Array<{ id: number; target: RuleTarget; textAr: string; diagnosisId: number; proposeGroup: boolean }>;
}
